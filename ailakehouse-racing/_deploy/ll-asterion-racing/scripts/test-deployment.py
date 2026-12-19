"""Local regression checks for the host archive and native catalog bootstrap."""
import importlib.util
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
BUILDER = ROOT / "scripts/build-host-payload.py"


class DeploymentTest(unittest.TestCase):
    def test_release_acceptance_and_checksum(self):
        def command(*args):
            return subprocess.run([sys.executable, str(BUILDER), *map(str, args)],
                                  env=dict(os.environ, PYTHONDONTWRITEBYTECODE="1"),
                                  capture_output=True, text=True)

        with tempfile.TemporaryDirectory() as temporary:
            archive = Path(temporary) / "release.zip"
            build = command(archive)
            self.assertEqual(build.returncode, 0, build.stderr)
            digest = build.stdout.split()[0]
            self.assertEqual(command("--verify", archive, digest).returncode, 0)
            self.assertNotEqual(command("--verify", archive, "0" * 64).returncode, 0)
            with ZipFile(archive, "a") as payload:
                payload.writestr("ingestion/.env", "SENSITIVE_FIXTURE=1")
            self.assertNotEqual(command("--verify", archive).returncode, 0)

    def test_boot_orders_catalog_access_seed_and_mount_before_readiness(self):
        spec = importlib.util.spec_from_file_location("boot", ROOT / "bootstrap/firstboot.py")
        boot = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(boot)
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            app = home / "asterion"
            (app / "ingestion").mkdir(parents=True)
            (app / "init").symlink_to(ROOT / "init", target_is_directory=True)
            (app / ".asterion-release-payload-installed").write_text("digest")
            runtime = home / ".asterion-runtime.env"
            runtime.write_text("ORACLE_USER=ASTERION\nORACLE_PASSWORD=schema-fixture\n"
                               "ADB_ADMIN_PASSWORD=admin-fixture\nIMAGE_INDEX_WARMUP=false\n"
                               "AI_DATA_CATALOG_URL=https://example.invalid/catalog\n"
                               "ASTERION_CATALOG_REGISTRATION_WAREHOUSE=s3://fixture\n"
                               "ASTERION_CATALOG_REGISTRATION_ENDPOINT=https://example.invalid\n")
            runtime.chmod(0o600)
            commands = []

            def run(args, **kwargs):
                self.assertFalse((app / "ingestion/bootstrap-state/ready").exists())
                commands.append(args)
                return SimpleNamespace(returncode=0)

            with patch.object(boot, "HOME", home), patch.object(boot, "http_ready", return_value=True), \
                    patch.object(boot.subprocess, "run", side_effect=run):
                boot.main()

            access = next(i for i, cmd in enumerate(commands) if cmd[-1].endswith("configure-ai-catalog-access.py"))
            seed = next(i for i, cmd in enumerate(commands) if "ASTERION_NATIVE_CATALOG_SEED" in cmd)
            mount = next(i for i, cmd in enumerate(commands) if "--native" in cmd)
            self.assertLess(access, seed)
            self.assertLess(seed, mount)
            self.assertTrue((app / "ingestion/bootstrap-state/ready").is_file())
            self.assertNotIn("admin-fixture", (app / "ingestion/.env").read_text())

    def test_private_federation_binds_only_the_imds_vnic(self):
        spec = importlib.util.spec_from_file_location("boot", ROOT / "bootstrap/firstboot.py")
        boot = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(boot)
        with tempfile.TemporaryDirectory() as directory:
            home = Path(directory)
            app = home / "asterion"
            (app / "ingestion").mkdir(parents=True)
            (app / "init").symlink_to(ROOT / "init", target_is_directory=True)
            (app / ".asterion-release-payload-installed").write_text("digest")
            runtime = home / ".asterion-runtime.env"
            runtime.write_text("ASTERION_FEDERATION_LOCAL=true\nASTERION_FEDERATION_PRIVATE=true\n"
                               "ASTERION_ADMIN_TOKEN=fixture\nFEDERATION_POSTGRES_HOST=demo.internal\n"
                               "ADB_ADMIN_PASSWORD=fixture\nIMAGE_INDEX_WARMUP=false\n")
            runtime.chmod(0o600)
            commands = []

            def run(args, **kwargs):
                commands.append((args, kwargs.get("env", {})))
                stdout = "healthy" if args[:2] == ("podman", "inspect") else "container-id"
                return SimpleNamespace(returncode=0, stdout=stdout)

            with patch.object(boot, "HOME", home), patch.object(boot, "http_ready", return_value=True), \
                    patch.object(boot, "primary_private_ip", return_value="10.42.3.9"), \
                    patch.object(boot.subprocess, "run", side_effect=run):
                boot.main()
            env = (app / "ingestion/.env").read_text()
            self.assertIn("FEDERATION_BIND_ADDRESS=10.42.3.9", env)
            self.assertIn("COMPOSE_PROFILES=federation", env)
            provisioning = next(env for args, env in commands if "scripts/provision-adb.js" in args)
            self.assertEqual(provisioning["ASTERION_FEDERATION_PRIVATE"], "true")
            self.assertTrue(any(args[-2:] == ("--federate", "postgres") for args, _ in commands))

    def test_native_catalog_reconciles_only_missing_permissions(self):
        spec = importlib.util.spec_from_file_location(
            "catalog", ROOT / "init/configure-ai-catalog-access.py")
        catalog = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(catalog)

        class Client:
            def __init__(self):
                self.writes = []

            def request(self, method, path, body=None):
                if method == "POST":
                    self.writes.append((path, body))
                    return {}
                if path.endswith("/principals"):
                    return {"principals": [{"principalType": "USER", "principalName": "ASTERION"}]}
                if "/grants/" in path:
                    key = path.split("/grants/", 1)[1]
                    grants = catalog.GRANTS[key] - {"SELECT_TABLE"}
                    return {"principalType": "GROUP", "principalName": catalog.GROUP,
                            "privileges": [{"privilegeName": grant} for grant in grants]}
                return {}

        client = Client()
        catalog.reconcile(client, "ASTERION")
        self.assertEqual(len(client.writes), 1)
        self.assertEqual(client.writes[0][1]["privileges"], [{"privilegeName": "SELECT_TABLE"}])


if __name__ == "__main__":
    unittest.main()
