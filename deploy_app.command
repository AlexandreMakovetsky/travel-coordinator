#!/bin/bash
cd "$(dirname "$0")"
echo "🚀 Preparing to Deploy to Firebase..."
echo "Checking authentication..."

# Use npx to run firebase-tools without global install
npx firebase-tools login
if [ $? -eq 0 ]; then
    echo "✅ Auto-Login successful. Deploying..."
    npx firebase-tools deploy --only hosting
else
    echo "❌ Login failed."
fi
