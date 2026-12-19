"""Seed the raw cooling design CSV into the ADB-backed Iceberg REST catalog."""
from copy import deepcopy
from collections import Counter
import hashlib
import time
import urllib.request
import urllib.error
import urllib.parse
import json
import re
import os
from pathlib import Path
from urllib.parse import quote

import pyarrow as pa
import pyarrow.csv as csv
from pyiceberg.catalog import load_catalog
from pyiceberg.manifest import read_manifest_list, write_manifest, write_manifest_list

def option(name, fallback):
    return os.environ.get(name) or fallback


def enabled(name, fallback=False):
    return option(name, str(fallback)).lower() in ("1", "true", "yes", "on")


def catalog_name(name, fallback):
    value = option(name, fallback)
    if not re.fullmatch(r"[a-zA-Z][a-zA-Z0-9_]*", value):
        raise ValueError(f"{name} must be an Iceberg identifier")
    return value


NAMESPACE = catalog_name("ICEBERG_SEED_NAMESPACE", "bronze")
PRIMARY = catalog_name("ICEBERG_SEED_TABLE", "cooling_design_raw")
COLUMNS = pa.schema([
    ("design_id", pa.string()),
    ("design_name", pa.string()),
    ("family", pa.string()),
    ("added_kg", pa.float64()),
    ("description", pa.string()),
    ("drawing_path", pa.string()),
    ("document_id", pa.string()),
])


DATASETS = {
    "cooling_design_raw": COLUMNS,
    "cooling_design_changes": COLUMNS,
    "cooling_test_sessions": pa.schema([
        (name, pa.string()) for name in
        ("session_id", "race_id", "car_id", "design_id", "circuit", "condition")
    ]),
    "fuel_pump_telemetry": pa.schema([
        ("case_id", pa.string()),
        ("car_id", pa.string()),
        ("lap_no", pa.int32()),
        ("pump_temp_c", pa.decimal128(7, 2)),
        ("limit_c", pa.decimal128(7, 2)),
        ("pressure_bar", pa.decimal128(7, 2)),
        ("flow_lph", pa.decimal128(7, 2)),
        ("evidence_origin", pa.string()),
    ]),
    "cooling_requirements": pa.schema([
        (name, pa.string()) for name in
        ("requirement_id", "requirement_type", "requirement_name", "document_id")
    ]),
}


def read_datasets():
    for name, schema in DATASETS.items():
        source = Path("/workspace/app/demodata/bronze") / (name + ".csv")
        url = os.environ.get("ICEBERG_SEED_CSV_URL") if name == "cooling_design_raw" else None
        if url:
            if urllib.parse.urlsplit(url).scheme not in ("http", "https"):
                raise ValueError("ICEBERG_SEED_CSV_URL must use HTTP or HTTPS")
            with urllib.request.urlopen(url, timeout=60) as response:
                content = response.read()
        else:
            if name == "cooling_design_raw":
                source = Path(option("ICEBERG_SEED_CSV_PATH", str(source)))
            content = source.read_bytes()
        data = csv.read_csv(pa.py_buffer(content), convert_options=csv.ConvertOptions(column_types=schema))
        yield name, data, hashlib.sha256(content).hexdigest()


def split_s3_location(location):
    if not location.startswith(("s3://", "s3a://", "s3n://")):
        raise RuntimeError(f"Expected an S3-style Iceberg location, got: {location}")
    path = location.split("://", 1)[1]
    bucket, _, object_name = path.partition("/")
    if not bucket or not object_name:
        raise RuntimeError(f"Invalid S3-style Iceberg location: {location}")
    return bucket, object_name


def to_oci_location(location, namespace):
    bucket, object_name = split_s3_location(location)
    return f"oci://{bucket}@{namespace}/{object_name}"


def to_native_object_uri(location, namespace, region):
    bucket, object_name = split_s3_location(location)
    encoded_object = quote(object_name, safe="")
    return f"https://objectstorage.{region}.oraclecloud.com/n/{namespace}/b/{bucket}/o/{encoded_object}"


def adb_metadata_s3_path(original, prefix):
    marker = "/metadata/"
    if marker not in original:
        raise RuntimeError(f"Expected Iceberg metadata path to contain {marker}: {original}")
    head, tail = original.rsplit(marker, 1)
    return f"{head}{marker}{prefix.strip('/')}/{tail}"


def remove_existing(io, location):
    try:
        io.delete(location)
    except FileNotFoundError:
        pass


def publish_adb_metadata(table, namespace, region):
    """Publish ADB-compatible paths without changing the REST catalog snapshot."""
    output_prefix = option("ICEBERG_SEED_ADB_METADATA_PREFIX", "adb_oci").strip("/")
    if not output_prefix or ".." in output_prefix.split("/"):
        raise ValueError("Invalid ADB metadata object prefix")
    snapshot = table.current_snapshot()
    if snapshot is None:
        raise RuntimeError("Cannot publish ADB metadata because the Iceberg table has no current snapshot.")

    manifest_files = list(read_manifest_list(table.io.new_input(snapshot.manifest_list)))
    new_manifest_files = []

    for manifest_file in manifest_files:
        entries = manifest_file.fetch_manifest_entry(table.io, discard_deleted=False)
        new_manifest_s3 = adb_metadata_s3_path(manifest_file.manifest_path, output_prefix)
        remove_existing(table.io, new_manifest_s3)
        writer = write_manifest(
            table.metadata.format_version,
            table.spec(),
            table.schema(),
            table.io.new_output(new_manifest_s3),
            snapshot.snapshot_id,
            "null",
        )
        with writer:
            for entry in entries:
                entry_copy = deepcopy(entry)
                entry_copy.data_file._data[1] = to_oci_location(entry_copy.data_file.file_path, namespace)
                writer.add_entry(entry_copy)
        new_manifest = writer.to_manifest_file()
        new_manifest._data[0] = to_oci_location(new_manifest_s3, namespace)
        new_manifest_files.append(new_manifest)

    new_manifest_list_s3 = adb_metadata_s3_path(snapshot.manifest_list, output_prefix)
    remove_existing(table.io, new_manifest_list_s3)
    with write_manifest_list(
        table.metadata.format_version,
        table.io.new_output(new_manifest_list_s3),
        snapshot.snapshot_id,
        getattr(snapshot, "parent_snapshot_id", None),
        getattr(snapshot, "sequence_number", None),
        "null",
    ) as manifest_list_writer:
        manifest_list_writer.add_manifests(new_manifest_files)

    metadata_location = table.metadata_location
    with table.io.new_input(metadata_location).open() as handle:
        metadata = json.load(handle)

    metadata["location"] = to_oci_location(metadata.get("location", ""), namespace)
    for log_entry in metadata.get("metadata-log", []):
        if "metadata-file" in log_entry:
            log_entry["metadata-file"] = to_oci_location(log_entry["metadata-file"], namespace)
    for metadata_snapshot in metadata.get("snapshots", []):
        if metadata_snapshot.get("snapshot-id") == snapshot.snapshot_id:
            metadata_snapshot["manifest-list"] = to_oci_location(new_manifest_list_s3, namespace)
        elif "manifest-list" in metadata_snapshot:
            metadata_snapshot["manifest-list"] = to_oci_location(metadata_snapshot["manifest-list"], namespace)

    new_metadata_s3 = adb_metadata_s3_path(metadata_location, output_prefix)
    with table.io.new_output(new_metadata_s3).create(overwrite=True) as handle:
        handle.write(json.dumps(metadata, separators=(",", ":")).encode("utf-8"))

    return to_native_object_uri(new_metadata_s3, namespace, region)


class SeedError(RuntimeError):
    pass


OWNER = "asterion-aicat-bronze-v1"


def log(message):
    print(message, flush=True)


def authenticate(root, schema, password):
    data = urllib.parse.urlencode({"grant_type": "client_credentials", "client_id": schema,
                                  "client_secret": password, "scope": "PRINCIPAL_ROLE:ALL"}).encode()
    for attempt in range(3):
        try:
            request = urllib.request.Request(root + "/v1/auth/token", data=data)
            with urllib.request.urlopen(request, timeout=60) as response:
                return json.load(response)["access_token"]
        except urllib.error.HTTPError as error:
            error.close()
            if error.code not in {404, 429, 502, 503, 504}:
                raise SeedError(f"Catalog authentication returned HTTP {error.code}") from None
        except (urllib.error.URLError, TimeoutError):
            pass
        if attempt < 2:
            time.sleep(5)
    return None


def seed_table(catalog, name, data, digest):
    from pyiceberg.exceptions import NoSuchTableError
    primary = name == "cooling_design_raw"
    identifier = (NAMESPACE, PRIMARY if primary else name)
    automatic = enabled("ICEBERG_SEED_AUTO_CREATE", True)
    overwrite = primary and enabled("ICEBERG_SEED_OVERWRITE") and automatic
    try:
        table = catalog.load_table(identifier)
    except NoSuchTableError:
        if not automatic:
            raise
        location = (os.environ.get("ICEBERG_SEED_TABLE_LOCATION") or None) if primary else None
        table = catalog.create_table(identifier, schema=data.schema, location=location, properties={
            "format-version": "2", "asterion.seed.owner": OWNER,
            "asterion.seed.sha256": digest,
        })
    owned = (table.properties.get("asterion.seed.owner") == OWNER
             and table.properties.get("asterion.seed.sha256") == digest)
    legacy = (name == "cooling_design_raw" and catalog.name == "asterion"
              and not table.properties.get("asterion.seed.owner") and table.current_snapshot() is not None)
    owned_table = table.properties.get("asterion.seed.owner") == OWNER
    if automatic and not (owned or legacy or (overwrite and owned_table)):
        raise SeedError(f"Existing bronze.{name} is not this seed; refusing to change it")
    # An append commits a single snapshot atomically. A retry after a lost response
    # observes that snapshot instead of appending the same rows a second time.
    if table.current_snapshot() is None:
        if not automatic:
            raise SeedError(f"Existing {identifier} has no snapshot")
        table.append(data)
        table.refresh()
    actual = table.scan().to_arrow()
    actual_rows = Counter(tuple(row.values()) for row in actual.to_pylist())
    expected_rows = Counter(tuple(row.values()) for row in data.to_pylist())
    if overwrite and owned_table and actual_rows != expected_rows:
        with table.transaction() as transaction:
            transaction.overwrite(data)
            transaction.set_properties({"asterion.seed.sha256": digest})
        table.refresh()
        actual = table.scan().to_arrow()
        actual_rows = Counter(tuple(row.values()) for row in actual.to_pylist())
    if actual.column_names != data.column_names or actual_rows != expected_rows:
        raise SeedError(f"bronze.{name} differs from packaged data; refusing to overwrite it")
    log(f"bronze.{name}: verified {actual.num_rows} rows; snapshot={table.current_snapshot().snapshot_id}")
    return table


def seed_native_catalog(options):
    root = os.environ['AI_DATA_CATALOG_URL'].rstrip('/')
    token = authenticate(root, os.environ['ORACLE_USER'], os.environ['ORACLE_PASSWORD'])
    if token is None:
        raise SeedError("AI Catalog authentication is unavailable.")
    catalog = load_catalog("asterion-native", **{
        **options, "uri": root, "token": token,
        "s3.endpoint": os.environ.get("AI_DATA_CATALOG_S3_ENDPOINT") or options["s3.endpoint"],
    })
    if enabled("ICEBERG_SEED_AUTO_CREATE", True):
        catalog.create_namespace_if_not_exists(NAMESPACE)
    for name, data, digest in read_datasets():
        seed_table(catalog, name, data, digest)


def main():
    if PRIMARY != "cooling_design_raw" and PRIMARY in DATASETS:
        raise ValueError("The primary table override collides with another Asterion seed")
    file_io = option("ICEBERG_SEED_FILE_IO", "oci_file_io.OCIS3FsspecFileIO")
    if file_io == "seed_product_master.OCIS3FsspecFileIO":
        file_io = "oci_file_io.OCIS3FsspecFileIO"
    options = {
        "type": "rest",
        "uri": os.environ.get("ICEBERG_REST_CATALOG_URI", "http://gravitino:1525/iceberg"),
        "py-io-impl": file_io,
        "s3.endpoint": os.environ["GRAVITINO_S3_ENDPOINT"],
        "s3.region": os.environ["GRAVITINO_S3_REGION"],
        "s3.force-virtual-addressing": str(not enabled("GRAVITINO_S3_PATH_STYLE_ACCESS", True)).lower(),
        "s3.access-key-id": os.environ["GRAVITINO_S3_ACCESS_KEY_ID"],
        "s3.secret-access-key": os.environ["GRAVITINO_S3_SECRET_ACCESS_KEY"],
    }
    if os.environ.get("ASTERION_NATIVE_CATALOG_SEED") == "true":
        seed_native_catalog(options)
        return
    catalog = load_catalog("asterion", **options)
    if enabled("ICEBERG_SEED_AUTO_CREATE", True):
        catalog.create_namespace_if_not_exists(NAMESPACE)
        catalog.create_namespace_if_not_exists("gold")
    tables = {}
    for name, data, digest in read_datasets():
        tables[name] = seed_table(catalog, name, data, digest)
    output = os.environ.get("ICEBERG_ADB_RESULT")
    if output:
        endpoint = options["s3.endpoint"]
        host = urllib.parse.urlsplit(endpoint).hostname or ""
        endpoint_namespace, separator, _ = host.partition(".compat.objectstorage.")
        namespace = os.environ.get("OBJECT_NAMESPACE") or (endpoint_namespace if separator else "")
        if not namespace:
            raise RuntimeError("Supply the OCI S3-compatible endpoint to publish ADB metadata.")
        uris = [publish_adb_metadata(tables[name], namespace, options["s3.region"])
                for name in ("cooling_design_raw", "cooling_design_changes", "fuel_pump_telemetry")]
        result = Path(output)
        temporary = result.with_suffix(".tmp")
        temporary.write_text("\n".join(uris) + "\n")
        temporary.replace(result)


if __name__ == "__main__":
    main()
