FROM docker.io/python:3.11-slim
RUN pip install --no-cache-dir "pyiceberg[pyarrow,s3fs]==0.11.1"
WORKDIR /workspace/seeder
COPY seed_designs.py oci_file_io.py ./
ENTRYPOINT ["python", "seed_designs.py"]
