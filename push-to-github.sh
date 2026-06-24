#!/bin/bash
# Run this once from your terminal to push team-tracker to GitHub
set -e

cd "$(dirname "$0")"

echo "→ Removing old .git folder..."
rm -rf .git

echo "→ Initialising git..."
git init
git branch -M main

echo "→ Setting git identity..."
git config user.email "williamaddo4366@gmail.com"
git config user.name "William"

echo "→ Staging files..."
git add .
git commit -m "Initial commit"

echo "→ Adding remote..."
git remote add origin https://github.com/Williamaddo4366/team-tracker.git

echo "→ Pushing..."
git push -u origin main

echo "✅ Done! Code is live at https://github.com/Williamaddo4366/team-tracker"
