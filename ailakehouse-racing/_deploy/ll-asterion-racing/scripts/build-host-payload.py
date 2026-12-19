"""Build and verify an Asterion host payload with only init and application files."""
import hashlib
from pathlib import Path, PurePosixPath
import sys
import tempfile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from bootstrap.firstboot import REQUIRED, extract_payload

EXCLUDED_DIRS = {"bootstrap-state", "node_modules", "dist", "wallet", "source-wallet", "__pycache__", ".git"}
EXCLUDED_NAMES = {".DS_Store", ".npmrc", "tnsnames.ora", "sqlnet.ora", "ojdbc.properties"}
EXCLUDED_SUFFIXES = {".zip", ".p12", ".sso", ".pem", ".jks", ".key", ".pyc"}
def include(path):
    if any(part in EXCLUDED_DIRS for part in path.parts):
        return False
    if path.name == ".env.example":
        return True
    return not (
        path.name.startswith(".env")
        or path.name in EXCLUDED_NAMES
        or path.suffix.lower() in EXCLUDED_SUFFIXES
    )


def verify(archive_path, checksum=None):
    with ZipFile(archive_path) as archive:
        for name in archive.namelist():
            path = PurePosixPath(name)
            if not path.parts or path.parts[0] not in ("init", "ingestion") or not include(path):
                raise RuntimeError("Release contains a file outside the permitted payload.")
        if archive.testzip() is not None:
            raise RuntimeError("Release ZIP failed its integrity check.")
    with tempfile.TemporaryDirectory() as directory:
        extract_payload(archive_path, Path(directory))
    digest = hashlib.sha256(archive_path.read_bytes()).hexdigest()
    if checksum and digest != checksum:
        raise RuntimeError("Release ZIP differs from the image build checksum.")
    return digest


def build(output):
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=output.parent) as stage:
        temporary = Path(stage) / output.name
        with ZipFile(temporary, "w", compression=ZIP_DEFLATED) as archive:
            for folder in ("init", "ingestion"):
                for source in sorted((ROOT / folder).rglob("*")):
                    relative = source.relative_to(ROOT)
                    if not include(relative):
                        continue
                    if source.is_symlink():
                        raise RuntimeError(f"Unsafe symlink in host payload: {relative}")
                    if not source.is_file():
                        continue
                    info = ZipInfo(relative.as_posix(), date_time=(1980, 1, 1, 0, 0, 0))
                    info.external_attr = (source.stat().st_mode & 0o177777) << 16
                    archive.writestr(info, source.read_bytes(), compress_type=ZIP_DEFLATED)
        verify(temporary)
        temporary.replace(output)
    print(f"{hashlib.sha256(output.read_bytes()).hexdigest()}  {output}")


if __name__ == "__main__":
    if len(sys.argv) in (3, 4) and sys.argv[1] == "--verify":
        print(verify(Path(sys.argv[2]), sys.argv[3] if len(sys.argv) == 4 else None))
        sys.exit(0)
    if len(sys.argv) != 2:
        sys.exit("Usage: build-host-payload.py OUTPUT_ZIP | --verify ZIP [EXPECTED_SHA256]")
    build(Path(sys.argv[1]).resolve())
