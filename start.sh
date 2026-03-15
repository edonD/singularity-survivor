#!/bin/bash
# ============================================================
# start.sh — Launch the autonomous game development agent
# Run this from the game directory:
#   cd /home/ubuntu/workspace/singularity-survivor
#   bash start.sh
#
# The agent runs in a tmux session that persists after SSH disconnect.
# To check:  tmux attach -t game
# To detach: Ctrl+B, D
# To stop:   tmux kill-session -t game
# ============================================================

GAME_DIR="$(pwd)"
SESSION="game"

echo ""
echo "================================================"
echo "  Singularity Survivor — Autonomous Game Dev"
echo "  Directory: $GAME_DIR"
echo "  $(date)"
echo "================================================"
echo ""

# Verify we're in the right place
if [ ! -f program.md ]; then
    echo "ERROR: program.md not found."
    echo "Make sure you're in the singularity-survivor directory."
    exit 1
fi

# Verify tools
echo "Checking tools..."
for tool in node claude tmux git; do
    if command -v $tool &>/dev/null; then
        echo "  $tool: OK ($(command -v $tool))"
    else
        echo "  $tool: MISSING!"
        exit 1
    fi
done

# Verify API key
if [ -z "$ANTHROPIC_API_KEY" ]; then
    echo ""
    echo "  ERROR: ANTHROPIC_API_KEY is not set!"
    echo "  Run: export ANTHROPIC_API_KEY=sk-ant-..."
    exit 1
fi
echo "  ANTHROPIC_API_KEY: set"
echo ""

# Verify git repo
if [ ! -d .git ]; then
    echo "  WARNING: No git repo. Initializing..."
    git init
    git add -A
    git commit -m "Initial baseline"
fi
echo "  Git: $(git log --oneline -1)"
echo ""

# Kill existing session if any
tmux kill-session -t "$SESSION" 2>/dev/null

# Create the agent runner script
cat > /tmp/run_game.sh << AGENT
#!/bin/bash
cd $GAME_DIR

claude --dangerously-skip-permissions \\
    -p "Read program.md. It contains your complete instructions — game design spec, technical requirements, quality bar, and the autonomous development loop.

SETUP:
1. Read program.md fully — it is your blueprint.
2. Read index.html and game.js — they are your current baseline.
3. Create branch: git checkout -b autodev/game
4. Initialize results.tsv with the header row.
5. Assess the baseline state and log it.

THEN: Begin the autonomous development loop as described in program.md.
- Implement all 12 core systems to the quality bar specified.
- Every commit should be a meaningful improvement.
- Log every iteration to results.tsv.
- NEVER STOP. Loop forever. Do not ask for permission. The human is away.
- Push the boundaries of what a browser game can be.
- If you run out of features to add, add more content, more story, more polish, more secrets.
- The game should make players forget they're in a browser."
AGENT

chmod +x /tmp/run_game.sh

# Start in detached tmux
tmux new-session -d -s "$SESSION" "bash /tmp/run_game.sh"

sleep 1
echo "================================================"
echo "  AGENT STARTED"
echo "================================================"
echo ""
tmux ls
echo ""
echo "  To watch:   tmux attach -t $SESSION"
echo "  To detach:  Ctrl+B, D"
echo "  To stop:    tmux kill-session -t $SESSION"
echo "  To check:   git log --oneline -10"
echo "  To play:    scp the files and open index.html"
echo ""
