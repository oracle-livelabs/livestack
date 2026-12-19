terraform {
  required_version = ">= 1.5"
  required_providers {
    oci = {
      source  = "oracle/oci"
      version = ">= 7.0, < 9.0"
    }
  }
}

variable "compartment_ocid" { type = string }
variable "availability_domain" { type = string }
variable "subnet_ocid" { type = string }
variable "network_security_group_ocids" { type = list(string) }
variable "base_image_ocid" { type = string }
variable "ssh_public_key" { type = string }
variable "db_version" { type = string }
variable "db_name" {
  type    = string
  default = "ASTERIONLH"
  validation {
    condition     = can(regex("^[A-Za-z][A-Za-z0-9]{0,13}$", var.db_name))
    error_message = "Use 1 to 14 characters beginning with a letter."
  }
}
variable "adb_admin_password" {
  type      = string
  sensitive = true
}
variable "runtime_secret_ocid" { type = string }
variable "release_zip_url" {
  type      = string
  sensitive = true
  validation {
    condition     = can(regex("^https://objectstorage\\.", var.release_zip_url))
    error_message = "Use an HTTPS OCI Object Storage release URL."
  }
}
variable "instance_shape" {
  type    = string
  default = "VM.Standard.E5.Flex"
}
variable "instance_ocpus" {
  type    = number
  default = 8
}
variable "instance_memory_gb" {
  type    = number
  default = 64
}
variable "assign_public_ip" {
  type    = bool
  default = false
}

resource "oci_database_autonomous_database" "asterion" {
  compartment_id              = var.compartment_ocid
  display_name                = "Asterion Racing AI Lakehouse"
  db_name                     = var.db_name
  db_version                  = var.db_version
  db_workload                 = "DW"
  compute_model               = "ECPU"
  compute_count               = 2
  data_storage_size_in_tbs    = 1
  admin_password              = var.adb_admin_password
  is_mtls_connection_required = true
  subnet_id                   = var.subnet_ocid
  nsg_ids                     = var.network_security_group_ocids
}

resource "oci_core_instance" "asterion" {
  compartment_id      = var.compartment_ocid
  availability_domain = var.availability_domain
  display_name        = "Asterion Racing LiveStack"
  shape               = var.instance_shape

  shape_config {
    ocpus         = var.instance_ocpus
    memory_in_gbs = var.instance_memory_gb
  }

  create_vnic_details {
    subnet_id        = var.subnet_ocid
    nsg_ids          = var.network_security_group_ocids
    assign_public_ip = var.assign_public_ip
  }

  source_details {
    source_type = "image"
    source_id   = var.base_image_ocid
  }

  instance_options {
    are_legacy_imds_endpoints_disabled = true
  }

  metadata = {
    ssh_authorized_keys = var.ssh_public_key
    release_zip_url     = var.release_zip_url
    runtime_secret_ocid = var.runtime_secret_ocid
    adb_ocid            = oci_database_autonomous_database.asterion.id
    adb_service_name    = "${lower(var.db_name)}_high"
  }
}

output "application_private_url" {
  value = "http://${oci_core_instance.asterion.private_ip}:8505/"
}

output "adb_ocid" {
  value = oci_database_autonomous_database.asterion.id
}
