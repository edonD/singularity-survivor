# Singularity Survivor

16-bit browser survival game — built autonomously by Claude Code on EC2.

## Play the Game

| URL | Port |
|-----|------|
| http://34.207.241.19 | 80 |
| http://34.207.241.19:8080 | 8080 |

## Serve the Game (on the EC2 instance)

```bash
# Quick serve on port 8080
cd ~/workspace/singularity-survivor
npx serve -l 8080 .

# Or serve on both 80 and 8080 in background
sudo npx serve -l 80 . &
npx serve -l 8080 . &
```

## Start the Autonomous Dev Agent

```bash
cd ~/workspace/singularity-survivor
claude /login
bash start.sh
```

## Monitor Progress

```bash
tmux attach -t game        # Watch the agent live
git log --oneline -20       # See commits
cat results.tsv             # See iteration log
```

## SSH Access

```bash
ssh -i ~/.ssh/schemato-key.pem ubuntu@34.207.241.19
```
