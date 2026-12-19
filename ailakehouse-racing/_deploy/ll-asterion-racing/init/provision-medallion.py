#!/usr/bin/env python3
"""Add the medallion project without resetting existing Data Transforms objects."""
import json
import os
import subprocess
import sys
import uuid
from urllib.parse import quote

from data_transform_import import import_model


class ProvisionError(RuntimeError):
    pass


class Api:
    def __init__(self):
        self.base = os.environ['DT_BASE_URL'].rstrip('/')
        self.prefix = os.environ.get('DATA_TRANSFORMS_API_PREFIX', '/odi/odi-rest/v1')

    def request(self, method, path, payload=None, missing=False):
        command = ['curl', '-sS', '--config', os.environ['CURL_AUTH_CONFIG'],
                   '-b', os.environ['COOKIE_JAR'], '-c', os.environ['COOKIE_JAR'],
                   '--connect-timeout', '20', '--max-time', '120', '-X', method,
                   '-H', 'Accept: application/json', '-w', '\n%{http_code}']
        if payload is not None:
            command += ['-H', 'Content-Type: application/json', '--data-binary', '@-']
        command.append(self.base + self.prefix + path)
        result = subprocess.run(command, input=json.dumps(payload) if payload is not None else None,
                                stdout=subprocess.PIPE, stderr=subprocess.PIPE, universal_newlines=True)
        body, _, status = result.stdout.rpartition('\n')
        if missing and status == '404':
            return None
        if result.returncode or not status.startswith('2'):
            raise ProvisionError(f'{method} {path}: HTTP {status or "unavailable"}')
        return json.loads(body) if body.strip() else {}


def log(message):
    print('[medallion] ' + message, flush=True)


PROJECT = "asterion_medallion"
FLOW = "standardize_cooling_designs_incremental"
LOAD = "publish_cooling_designs_incremental"
SOURCE = "BRONZE_COOLING_DESIGN_ICEBERG"
CHANGE_SOURCE = "BRONZE_COOLING_CHANGES_ICEBERG"
CHANGE_FLOW = "merge_cooling_design_changes"
TARGET = "SILVER_COOLING_DESIGN_LAB"
PUBLISH = "COOLING_DESIGN_READY"
PUMP_SOURCE = "BRONZE_FUEL_PUMP_ICEBERG"
PUMP_TARGET = "AIEL_PUMP_SOURCE"
PUMP_FLOW = "standardize_fuel_pump_laps"


def component(store, attributes, source=False):
    value = {
        "name": store["name"], "globalId": str(uuid.uuid4()), "type": "DATASTORE",
        "boundToDataStoreId": store["globalId"], "boundToDataStoreName": store["name"],
        "boundToDataStoreType": store.get("dataStoreType", "TABLE"),
        "boundToDataStoreModel": store["modelCode"],
        "schemaName": store["schemaName"], "schemaGlobalId": store["schemaGlobalId"],
        "dataServerName": store["dataServerName"], "dataServerGlobalId": store["dataServerGlobalId"],
        "technology": store["technologyCode"], "syncState": "IN_SYNC", "deprecated": False,
        "uiCoordinates": "80,180" if source else "680,180", "attributes": attributes,
    }
    if source:
        value["connectedTo"] = ["Standardize"]
    else:
        value.update(connectedFrom=["Standardize"], integrationType="INCREMENTAL_UPDATE",
                     isMaxErrorsAsPercentage=False, options=[])
    return value


def attribute(column):
    fields = ("name", "position", "dataType", "dataTypeCode", "length", "scale")
    return {**{field: column[field] for field in fields if field in column},
            "globalId": str(uuid.uuid4()), "syncState": "IN_SYNC"}


def mapping(project, source, target, flow_name=FLOW):
    incoming = {column["name"].upper(): column["name"] for column in source["columns"]}
    pump = flow_name == PUMP_FLOW
    trimmed = {"CASE_ID", "CAR_ID"} if pump else set(incoming) - {"ADDED_KG"}
    uppercased = {"CASE_ID"} if pump else {"DESIGN_ID", "DOCUMENT_ID"}
    keys = {"CASE_ID", "CAR_ID", "LAP_NO"} if pump else {"DESIGN_ID"}
    expressions, target_columns = [], []
    for column in target["columns"]:
        name = column["name"]
        raw = source["name"] + "." + incoming[name.upper()]
        expression = raw
        if name.upper() in trimmed:
            expression = f"TRIM({raw})"
        if name.upper() in uppercased:
            expression = f"UPPER({expression})"
        expr = attribute(column)
        if expr.get("dataType") == "VARCHAR2":
            expr.update(dataType="VARCHAR", dataTypeCode="VARCHAR")
        expr.update(expressions={"INPUT1": expression}, connectedFrom=[raw])
        expressions.append(expr)
        attr = attribute(column)
        attr.update(executeOnHint="NO_HINT", insert=True, update=True,
                    checkNotNull=False, key=name.upper() in keys, active=True,
                    expressions={"INPUT1": "Standardize." + name})
        target_columns.append(attr)
    return {
        "name": flow_name, "projectName": project["name"], "projectCode": project["code"],
        "parentFolder": "DefaultFolder", "attachedSchemas": [source["schemaGlobalId"]],
        "cleanupOnError": False, "sources": [component(source, [attribute(c) for c in source["columns"]], True)],
        "targets": [component(target, target_columns)],
        "dbfunc_substitutions": [{
            "name": "Standardize", "globalId": str(uuid.uuid4()), "type": "EXPRESSION",
            "uiCoordinates": "370,180", "connectedFrom": [source["name"]],
            "connectedTo": [target["name"]], "attributes": expressions, "deprecated": False,
        }],
    }


def model(schema, technology, kinds):
    return {"technologyCode": technology, "schema": schema, "reverseType": "CUSTOMIZED",
            "reverseAgent": "Internal", "reverseContext": "GLOBAL", "reverseMask": "%",
            "reverseObjectTypes": kinds}


def find(items, name, key):
    return next((item for item in items if str(item.get(key, "")).casefold() == name.casefold()), None)


def ensure_schema(api, connection_id, name, technology):
    path = "/dataservers/id/" + quote(connection_id, safe="")
    connection = api.request("GET", path)
    existing = find(connection.get("schemas", []), name, "dataSchema")
    if existing:
        return existing
    # Preserve the working Gen2 logical-schema creation sequence before model import.
    api.request("POST", path + "/schemas", {
        "schemaShortName": name, "parentServer": connection["name"],
        "parentServerGlobalId": connection_id, "schemaName": connection["name"] + "." + name,
        "dataSchema": name, "workSchema": name, "logicalSchema": f"ADP_S{connection_id}_{name.upper()}_LS",
        "logicalSchemaTag": "IMPORTED_SCHEMA", "technology": technology, "default": True,
    })
    updated = find(api.request("GET", path).get("schemas", []), name, "dataSchema")
    if not updated or not updated.get("globalId"):
        raise RuntimeError(f"Data Transforms did not register the {name} schema.")
    return updated


def provision(api, oracle_id, iceberg_id, schema, agent="Internal"):
    source = ensure_schema(api, oracle_id, schema, "ORACLE")
    target = ensure_schema(api, iceberg_id, "gold", "APACHE_ICEBERG")

    def stores():
        return [store for store in api.request("GET", "/datastores")
                if str(store.get("dataServerGlobalId")) == str(oracle_id)
                and str(store.get("schemaGlobalId")) == str(source["globalId"])]

    project_name = PROJECT
    flow_name, flow_source, flow_target = FLOW, SOURCE, TARGET
    load_name, load_source = LOAD, PUBLISH
    needed = (flow_source, CHANGE_SOURCE, TARGET, flow_target, load_source, PUMP_SOURCE, PUMP_TARGET)
    if any(not find(stores(), name, "name") for name in needed):
        model_code = "ASTERION_MEDALLION"
        import_model(api, {"modelCode": model_code}, resume_only=True)
        reverse_model = find(api.request("GET", "/models"), model_code, "modelCode")
        if reverse_model and reverse_model.get("schema", {}).get("globalId") != source["globalId"]:
            raise RuntimeError("The Asterion Data Transforms model belongs to another schema.")
        if not reverse_model:
            reverse_model = api.request("POST", "/models", {
                "modelName": model_code, "modelCode": model_code, "parentFolder": "DefaultFolder",
                "technologyCode": "ORACLE", "schema": source,
            })
        for name in needed:
            if not find(stores(), name, "name"):
                payload = {**reverse_model, **model(source, "ORACLE", ["TABLE", "VIEW"]),
                           "reverseAgent": agent,
                           "reverseObjList": "'" + name + "'"}
                import_model(api, payload)

    project = api.request("GET", "/projects/name/" + quote(project_name, safe=""), missing=True)
    if isinstance(project, list):
        project = find(project, project_name, "name")
    if not project:
        project = api.request("POST", "/projects", {"name": project_name, "code": project_name.upper()})
    flows = api.request("GET", "/mappings")
    project_flows = [flow for flow in flows if flow.get("projectName") == project_name]
    project_loads = [load for load in api.request("GET", "/bulkload") if load.get("parentProjectName") == project_name]
    for name, source_name, target_name in (
        (flow_name, flow_source, flow_target), (CHANGE_FLOW, CHANGE_SOURCE, TARGET),
        (PUMP_FLOW, PUMP_SOURCE, PUMP_TARGET),
    ):
        if not find(project_flows, name, "name"):
            current_stores = stores()
            source_store, target_store = (find(current_stores, name, "name") for name in (source_name, target_name))
            if not source_store or not target_store:
                raise RuntimeError(f"Import {source_name} and {target_name} into the Asterion Oracle connection first.")
            api.request("POST", "/mappings", mapping(project, source_store, target_store, name))

    if find(project_loads, load_name, "bulkLoadName"):
        print("Asterion mapping and publishing load already exist.")
        return
    result = api.request("POST", "/bulkload", {
        "bulkLoadName": load_name, "parentProjectID": project["globalId"], "parentProjectName": project_name,
        "parentFolder": "DefaultFolder", "bulkLoadMode": "ICEBERG_INCREMENTAL",
        "sourceTechno": "ORACLE", "targetTechno": "APACHE_ICEBERG",
        "sourceModel": model(source, "ORACLE", ["TABLE", "VIEW"]),
        "targetModel": model(target, "APACHE_ICEBERG", ["TABLE"]),
        "chunkSize": 5, "sourceTables": [{"sourceTableName": load_source, "targetPreloadAction": "INCREMENTAL_MERGE"}],
    })
    if result.get("deploymentStatus") != "VALID":
        raise RuntimeError("The Data Transforms publication load did not validate. Check the job in the service UI.")
    print("Asterion mapping and publishing load are ready.")


def main():
    provision(Api(), os.environ["MEDALLION_ADB_ID"], os.environ["MEDALLION_AICAT_ID"],
              "PG", os.environ["MEDALLION_AGENT"])


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Never echo response bodies, variable payloads or SQL containing secrets.
        print('[medallion] ERROR: ' + (str(error) if isinstance(error, ProvisionError) else type(error).__name__), file=sys.stderr)
        sys.exit(1)
