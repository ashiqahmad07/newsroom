# Phase 10 — Terraform root (DigitalOcean as default; EKS-compatible module layout)
#
# Usage:
#   cd infra/terraform
#   cp terraform.tfvars.example terraform.tfvars   # fill secrets locally — never commit
#   terraform init
#   terraform plan
#   terraform apply

terraform {
  required_version = ">= 1.6.0"

  required_providers {
    digitalocean = {
      source  = "digitalocean/digitalocean"
      version = "~> 2.48"
    }
    kubernetes = {
      source  = "hashicorp/kubernetes"
      version = "~> 2.35"
    }
    helm = {
      source  = "hashicorp/helm"
      version = "~> 2.17"
    }
  }

  # Uncomment for remote state in prod:
  # backend "s3" {
  #   bucket = "newsroom-tf-state"
  #   key    = "prod/terraform.tfstate"
  #   region = "us-east-1"
  # }
}

provider "digitalocean" {
  token = var.do_token
}

variable "do_token" {
  type      = string
  sensitive = true
}

variable "project_name" {
  type    = string
  default = "newsroom"
}

variable "region" {
  type    = string
  default = "sgp1"
}

variable "environment" {
  type    = string
  default = "staging"
}

variable "k8s_node_size" {
  type    = string
  default = "s-4vcpu-8gb"
}

variable "k8s_node_count" {
  type    = number
  default = 3
}

variable "db_size" {
  type    = string
  default = "db-s-2vcpu-4gb"
}

variable "vpc_ip_range" {
  type    = string
  default = "10.120.0.0/16"
}

locals {
  tags = [var.project_name, var.environment]
}

resource "digitalocean_vpc" "main" {
  name     = "${var.project_name}-${var.environment}-vpc"
  region   = var.region
  ip_range = var.vpc_ip_range
}

resource "digitalocean_kubernetes_cluster" "main" {
  name     = "${var.project_name}-${var.environment}"
  region   = var.region
  version  = "1.31.1-do.1"
  vpc_uuid = digitalocean_vpc.main.id
  tags     = local.tags

  node_pool {
    name       = "default"
    size       = var.k8s_node_size
    node_count = var.k8s_node_count
    auto_scale = true
    min_nodes  = 2
    max_nodes  = 6
    tags       = local.tags
  }
}

# Primary Postgres + managed read replica (Delivery reads from replica)
resource "digitalocean_database_cluster" "postgres" {
  name                 = "${var.project_name}-${var.environment}-pg"
  engine               = "pg"
  version              = "16"
  size                 = var.db_size
  region               = var.region
  node_count           = 1
  private_network_uuid = digitalocean_vpc.main.id
  tags                 = local.tags
}

resource "digitalocean_database_replica" "postgres_read" {
  cluster_id = digitalocean_database_cluster.postgres.id
  name       = "${var.project_name}-${var.environment}-pg-read"
  size       = var.db_size
  region     = var.region
  tags       = local.tags
}

resource "digitalocean_database_db" "newsroom" {
  cluster_id = digitalocean_database_cluster.postgres.id
  name       = "newsroom"
}

resource "digitalocean_database_cluster" "redis" {
  name                 = "${var.project_name}-${var.environment}-redis"
  engine               = "redis"
  version              = "7"
  size                 = "db-s-1vcpu-1gb"
  region               = var.region
  node_count           = 1
  private_network_uuid = digitalocean_vpc.main.id
  tags                 = local.tags
}

# OpenSearch via Droplet + Docker for cost control in staging.
# Swap for managed OpenSearch / Elastic Cloud in large prod.
resource "digitalocean_droplet" "opensearch" {
  name     = "${var.project_name}-${var.environment}-os"
  region   = var.region
  size     = "s-2vcpu-4gb"
  image    = "docker-20-04"
  vpc_uuid = digitalocean_vpc.main.id
  tags     = concat(local.tags, ["opensearch"])
  user_data = file("${path.module}/scripts/opensearch-cloud-init.sh")
}

resource "digitalocean_project" "main" {
  name        = "${var.project_name}-${var.environment}"
  description = "Newsroom ${var.environment} infrastructure"
  purpose     = "Web Application"
  environment = title(var.environment)
  resources = [
    digitalocean_kubernetes_cluster.main.urn,
    digitalocean_database_cluster.postgres.urn,
    digitalocean_database_cluster.redis.urn,
    digitalocean_droplet.opensearch.urn,
  ]
}

output "kubeconfig" {
  value     = digitalocean_kubernetes_cluster.main.kube_config[0].raw_config
  sensitive = true
}

output "postgres_host" {
  value = digitalocean_database_cluster.postgres.host
}

output "postgres_replica_host" {
  value = digitalocean_database_replica.postgres_read.host
}

output "redis_host" {
  value = digitalocean_database_cluster.redis.host
}

output "opensearch_private_ip" {
  value = digitalocean_droplet.opensearch.ipv4_address_private
}

output "cluster_endpoint" {
  value = digitalocean_kubernetes_cluster.main.endpoint
}
