NM=/home/claude/.npm-global/lib/node_modules
/opt/npm-tools/node_modules/esbuild/bin/esbuild entry.tsx --bundle --outfile=bundle.js --jsx=automatic --define:process.env.NODE_ENV='"development"' --alias:@=/home/claude/nayora/src --alias:react=$NM/react --alias:react-dom=$NM/react-dom --log-level=warning
