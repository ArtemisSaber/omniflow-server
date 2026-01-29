#!/bin/bash

# Configuration
QUEUE_URL="${SQS_QUEUE_URL}"
REGION="${AWS_REGION}"
IMAGE_REPO="ghcr.io/ArtemisSaber/omniflow-server"
CONTAINER_NAME="omniflow-server"

echo "Starting SQS listener for $IMAGE_REPO..."

while true; do
  # Receive message from SQS
  MESSAGE=$(aws sqs receive-message \
    --queue-url "$QUEUE_URL" \
    --region "$REGION" \
    --wait-time-seconds 20 \
    --query 'Messages[0]' \
    --output json)

  if [ "$MESSAGE" != "null" ]; then
    RECEIPT_HANDLE=$(echo "$MESSAGE" | jq -r '.ReceiptHandle')
    BODY=$(echo "$MESSAGE" | jq -r '.Body')
    
    # Extract image tag
    IMAGE_TAG=$(echo "$BODY" | jq -r '.image_tag')
    
    if [ "$IMAGE_TAG" != "null" ]; then
      echo "New image detected: $IMAGE_TAG. Pulling and restarting..."
      
      # Pull new image
      docker pull "$IMAGE_REPO:$IMAGE_TAG"
      
      # Stop and remove old container
      docker stop "$CONTAINER_NAME" || true
      docker rm "$CONTAINER_NAME" || true
      
      # Start new container
      # Note: Add your specific docker run flags here (ports, env vars, volumes)
      docker run -d \
        --name "$CONTAINER_NAME" \
        -p 3000:3000 \
        "$IMAGE_REPO:$IMAGE_TAG"
      
      echo "Deployment complete for $IMAGE_TAG"
      
      # Delete message from queue
      aws sqs delete-message \
        --queue-url "$QUEUE_URL" \
        --region "$REGION" \
        --receipt-handle "$RECEIPT_HANDLE"
    else
      echo "Invalid message body: $BODY"
    fi
  fi
done
