"""Exercise the shipped contract without provisioning Oracle or Data Transforms."""
import csv
import json
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
FOUNDATION = ROOT / "db" / "foundation"
sys.path[:0] = [str(FOUNDATION), str(ROOT.parent / "init")]
from handoff import save

# The host script's filename contains hyphens.
from importlib.util import module_from_spec, spec_from_file_location

spec = spec_from_file_location("transforms", ROOT.parent / "init" / "provision-medallion.py")
transforms = module_from_spec(spec)
spec.loader.exec_module(transforms)


class FoundationContract(unittest.TestCase):
    def test_view_and_tools_over_packaged_fixtures(self):
        with (ROOT / "demodata/bronze/fuel_pump_telemetry.csv").open() as stream:
            raw = list(csv.DictReader(stream))
        self.assertEqual(len(raw), 9)
        supplied = [row for row in raw if row["evidence_origin"] == "KIT_SUPPLIED"]
        self.assertEqual(supplied, [{
            "case_id": "ASTERION-R1", "car_id": "01", "lap_no": "46",
            "pump_temp_c": "138", "limit_c": "125", "pressure_bar": "3.2",
            "flow_lph": "74", "evidence_origin": "KIT_SUPPLIED",
        }])
        self.assertTrue(all(row["evidence_origin"] == "SYNTHETIC_CONTEXT"
                            for row in raw if row["lap_no"] != "46"))

        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.execute("CREATE TABLE dual (dummy INTEGER)")
        db.execute("INSERT INTO dual VALUES (1)")
        for file in ("12_foundation.sql", "13_foundation_seed.sql", "13_foundation_seed.sql"):
            sql = (ROOT / "db" / "schema" / file).read_text()
            for statement in sql.split("\n/\n"):
                if statement.strip() and not statement.startswith("COMMENT"):
                    db.execute(statement)
        self.assertIsNone(db.execute(
            "SELECT name FROM sqlite_master WHERE name IN ('AIEL_PUMP_LAPS', 'aiel3_results')"
        ).fetchone())
        self.assertEqual(db.execute("SELECT COUNT(*) FROM aiel_pump_source").fetchone(), (0,))
        columns = ("case_id", "car_id", "lap_no", "pump_temp_c", "limit_c", "pressure_bar", "flow_lph")
        db.executemany("INSERT INTO aiel_pump_source VALUES (?, ?, ?, ?, ?, ?, ?)",
                       [tuple(row[column] for column in columns) for row in raw])
        db.executescript((FOUNDATION / "learner-view.sql").read_text())
        self.assertEqual(db.execute("SELECT COUNT(*) FROM aiel_pump_laps").fetchone(), (9,))
        row = self.run_query(db, "telemetry-tool.sql",
                             case_id="ASTERION-R1", car_id="01", lap_no=46)
        self.assertEqual(row, [("01", 46, 138, 125, 13)])
        self.assertEqual(db.execute("SELECT pressure_bar, flow_lph FROM aiel_pump_laps WHERE lap_no=46")
                         .fetchone(), (3.2, 74))

        sims = self.run_query(db, "simulation-tool.sql")
        self.assertEqual(sims, [("A", 112, 0, "SIM-A"), ("B", 96, 0.4, "SIM-B"), ("C", 94, 1.1, "SIM-C")])
        self.assertEqual(self.run_query(db, "simulation-comparison.sql")[0],
                         ("B", 96, 0.4, "SIM-B", "ELIGIBLE"))
        self.assertEqual(self.run_query(db, "requirements-tool.sql", design="B"), [
            ("BRACKET-B", "Leak test", "TP-B-01"),
            ("BRACKET-B", "Mounting inspection", "TP-B-01"),
        ])
        db.executescript("BEGIN;\n" + (FOUNDATION / "prerelease-seed.sql").read_text())
        self.assertEqual(self.run_query(db, "missing-result-tool.sql", design="B"), [
            ("KIT-B-02", "Mounting inspection", "TP-B-01"),
            ("KIT-B-03", "Leak test", "TP-B-01"),
        ])
        self.assertEqual(db.execute(
            "SELECT kit_id, check_name FROM aiel3_results WHERE status = 'FAIL'"
        ).fetchall(), [("KIT-B-04", "Leak test")])
        self.assertEqual(db.execute(
            "SELECT COUNT(*) FROM aiel3_results WHERE kit_id = 'KIT-B-01' AND status = 'PASS'"
        ).fetchone(), (2,))

    def test_recovery_restores_only_a_missing_assessed_row(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        sql = (ROOT / "db/schema/12_foundation.sql").read_text()
        db.execute(sql.split("\n/\n", 1)[0])
        db.execute("CREATE TABLE dual (dummy INTEGER)")
        db.execute("INSERT INTO dual VALUES (1)")
        recovery = (FOUNDATION / "recovery-pump-row.sql").read_text()
        db.executescript("BEGIN;\n" + recovery)
        self.assertEqual(db.execute("SELECT car_id, lap_no, pump_temp_c FROM aiel_pump_source")
                         .fetchall(), [("01", 46, 138)])
        db.execute("UPDATE aiel_pump_source SET pump_temp_c = 139")
        db.executescript("BEGIN;\n" + recovery)
        self.assertEqual(db.execute("SELECT pump_temp_c FROM aiel_pump_source").fetchall(), [(139,)])

    def run_query(self, db, file, **params):
        return db.execute((FOUNDATION / file).read_text(), params).fetchall()

    def test_incremental_mapping_uses_pump_keys_and_keeps_car_id_text(self):
        def datastore(name, columns):
            return {
                "name": name, "globalId": name, "modelCode": "M", "schemaName": "ASTERION",
                "schemaGlobalId": "schema", "dataServerName": "server",
                "dataServerGlobalId": "server", "technologyCode": "ORACLE",
                "columns": [{"name": column, "position": position, "dataType": kind}
                            for position, (column, kind) in enumerate(columns)],
            }

        columns = [(name, "VARCHAR2" if name in {"CASE_ID", "CAR_ID"} else "NUMBER") for name in
                   ("CASE_ID", "CAR_ID", "LAP_NO", "PUMP_TEMP_C", "LIMIT_C", "PRESSURE_BAR", "FLOW_LPH")]
        flow = transforms.mapping(
            {"name": "asterion_medallion", "code": "ASTERION_MEDALLION"},
            datastore(transforms.PUMP_SOURCE, columns + [("EVIDENCE_ORIGIN", "VARCHAR2")]),
            datastore(transforms.PUMP_TARGET, columns), transforms.PUMP_FLOW,
        )
        self.assertEqual(flow["name"], "standardize_fuel_pump_laps")
        target = flow["targets"][0]
        self.assertEqual(target["boundToDataStoreName"], "AIEL_PUMP_SOURCE")
        self.assertEqual(target["integrationType"], "INCREMENTAL_UPDATE")
        self.assertEqual([col["name"] for col in target["attributes"] if col["key"]],
                         ["CASE_ID", "CAR_ID", "LAP_NO"])
        projected = {col["name"]: col["expressions"]["INPUT1"]
                     for col in flow["dbfunc_substitutions"][0]["attributes"]}
        self.assertEqual(projected["CAR_ID"], "TRIM(BRONZE_FUEL_PUMP_ICEBERG.CAR_ID)")
        self.assertEqual(projected["PUMP_TEMP_C"], "BRONZE_FUEL_PUMP_ICEBERG.PUMP_TEMP_C")
        self.assertNotIn("EVIDENCE_ORIGIN", projected)

    def test_checkpoint_preserves_scope_across_sessions(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "foundation.json"
            f1 = {"schema": "ASTERION", "view": "AIEL_PUMP_LAPS"}
            f2 = {"external_catalog": "resolved", "flow_ref": "editable", "endpoint": "https://example.invalid"}
            with self.assertRaises(ValueError):
                save(path, "learner", "F2", f2)
            save(path, "learner", "F1", f1)
            with self.assertRaises(ValueError):
                save(path, "other", "F2", f2)
            save(path, "learner", "F2", f2)
            saved = json.loads(path.read_text())
            self.assertEqual(saved["foundation"], {**f1, **f2})
            self.assertEqual(saved["version"], "2026-12-09.1")


if __name__ == "__main__":
    unittest.main()
