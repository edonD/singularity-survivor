#!/bin/bash
# ============================================================
# progress.sh — Check game dev progress from your local machine
# Usage: bash progress.sh
# ============================================================

IP="34.207.241.19"
KEY="$HOME/.ssh/schemato-key.pem"
SSH="ssh -o StrictHostKeyChecking=no -i $KEY ubuntu@$IP"

echo ""
echo "================================================"
echo "  Singularity Survivor — Progress Check"
echo "  $(date)"
echo "================================================"
echo ""

echo "--- Git Log (last 15 commits) ---"
$SSH "cd ~/workspace/singularity-survivor && git log --oneline -15" 2>/dev/null
echo ""

echo "--- Results TSV ---"
$SSH "cd ~/workspace/singularity-survivor && cat results.tsv 2>/dev/null || echo '(not created yet)'" 2>/dev/null
echo ""

echo "--- Files ---"
$SSH "cd ~/workspace/singularity-survivor && wc -l *.js *.html *.css 2>/dev/null" 2>/dev/null
echo ""

echo "--- Agent Status ---"
$SSH "tmux ls 2>/dev/null || echo 'No tmux sessions running'" 2>/dev/null
echo ""

echo "--- README (first 50 lines) ---"
$SSH "cd ~/workspace/singularity-survivor && head -50 README.md 2>/dev/null" 2>/dev/null
echo ""
