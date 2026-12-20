#!/bin/sh
# Self-signed certificate for LOCAL development only.
mkdir -p certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 \
  -keyout certs/server.key -out certs/server.crt \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,IP:127.0.0.1"
chmod 644 certs/server.key certs/server.crt   # dev only, so the container user can read it
echo "Created certs/server.crt and certs/server.key"
