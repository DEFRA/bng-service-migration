#!/bin/bash
# Creates the buckets and queues CDP Uploader needs, plus a bucket for BNG.
# Based on cdp-uploader's compose/01-start-localstack.sh.
set -e

export AWS_REGION=eu-west-2
export AWS_DEFAULT_REGION=eu-west-2
export AWS_ACCESS_KEY_ID=test
export AWS_SECRET_ACCESS_KEY=test
ep=http://localhost:4566

aws --endpoint-url="$ep" s3 mb s3://cdp-uploader-quarantine
aws --endpoint-url="$ep" s3 mb s3://bng-uploads

aws --endpoint-url="$ep" sqs create-queue --queue-name cdp-clamav-results
aws --endpoint-url="$ep" sqs create-queue --queue-name cdp-uploader-scan-results-callback.fifo \
  --attributes '{"FifoQueue":"true","ContentBasedDeduplication":"true"}'
aws --endpoint-url="$ep" sqs create-queue --queue-name cdp-uploader-download-requests

# Mock scanner: S3 put in quarantine -> mock-clamav queue
aws --endpoint-url="$ep" sqs create-queue --queue-name mock-clamav
aws --endpoint-url="$ep" s3api put-bucket-notification-configuration --bucket cdp-uploader-quarantine \
  --notification-configuration '{"QueueConfigurations":[{"QueueArn":"arn:aws:sqs:eu-west-2:000000000000:mock-clamav","Events":["s3:ObjectCreated:*"]}]}'

echo READY > /tmp/READY
