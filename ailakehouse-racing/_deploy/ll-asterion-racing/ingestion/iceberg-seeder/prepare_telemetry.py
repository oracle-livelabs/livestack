"""Publish the supplied F1 observation with the existing Gen2 catalog client."""
import csv
from pathlib import Path

import pyarrow as pa
import seed_product_master as seed


def main():
    schema = pa.schema([
        ("case_id", pa.string()), ("car_id", pa.string()), ("lap_no", pa.int64()),
        ("pump_temp_c", pa.float64()), ("limit_c", pa.float64()),
        ("pressure_bar", pa.float64()), ("flow_lph", pa.float64()),
    ])
    path = Path("/workspace/app/demodata/bronze/telemetry.csv")
    with path.open(newline="") as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != schema.names:
            raise ValueError("Unexpected telemetry columns")
        rows = []
        for row in reader:
            row["lap_no"] = int(row["lap_no"])
            for column in schema.names[3:]:
                row[column] = float(row[column])
            rows.append(row)
    if len(rows) != 1 or tuple(rows[0][k] for k in schema.names[:3]) != ("ASTERION-R1", "01", 46):
        raise ValueError("Expected the supplied F1 observation")
    observation = pa.Table.from_pylist(rows, schema=schema)
    warehouse = seed.derive_warehouse()
    catalog = seed.load_rest_catalog(warehouse)
    namespace = seed.env("ICEBERG_SEED_NAMESPACE", seed.DEFAULT_NAMESPACE)
    identifier = f"{namespace}.telemetry"
    catalog.create_namespace_if_not_exists(namespace)
    table = seed.load_existing_table(catalog, identifier)
    if table is None:
        table = catalog.create_table(identifier, schema=schema, location=f"{warehouse}/{namespace}/telemetry")
    existing = table.scan().to_arrow()
    if existing.schema.names != schema.names:
        raise ValueError(f"Unexpected schema in {identifier}")
    if not existing.num_rows:
        table.append(observation)
    elif existing.to_pylist() != rows:
        raise ValueError(f"Existing {identifier} differs from telemetry.csv")
    seed.publish_adb_metadata(catalog.load_table(identifier))


if __name__ == "__main__":
    main()
