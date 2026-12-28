terraform {
  required_version = ">= 1.8.0"
}

variable "app_slug" {
  type    = string
  default = "__APP_SLUG__"
}

variable "environment" {
  type    = string
  default = "hml"
}
