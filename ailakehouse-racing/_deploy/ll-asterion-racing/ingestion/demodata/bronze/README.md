# Asterion Bronze data

The Gen2 Bronze uploader preserves existing Object Storage objects on retry. Its five configured operational feeds retain their original filenames.

| File | Use |
| --- | --- |
| `product_master_raw.csv` | Engineering component names, categories and SKUs |
| `orders_pos_raw.csv` | Procurement order lines and quantities |
| `inventory_snapshot_raw.csv` | Workshop and logistics site inventory |
| `demand_signals_raw.jsonl` | Operations bulletins with component references |
| `product_images_manifest_raw.csv` | Availability of verified component imagery |
| `telemetry.csv` | Anthony’s original fuel-pump observation for F1 |

The facilitator publishes the telemetry CSV through the existing Iceberg seeder image before F1. The prepared Data Transforms workflow reads the registered Iceberg snapshot and merges the seven source fields into `PG.AIEL_PUMP_SOURCE`. Each learner creates their view in the assigned reservation.
