const bun = (process.env.BUN_PATH || `${process.env.HOME}/.bun/bin/bun`).trim();

module.exports = {
  apps: [
    {
      name: 'smknpas',
      script: bun,
      interpreter: 'none',
      args: 'run start',
      instances: 4,
      exec_mode: 'fork',
      reusePort: true, // Wajib agar 4 proses Bun bisa berbagi port 3001 di Linux
      env: {
        NODE_ENV: 'production',
      },
      error_file: './logs/error.log',
      out_file: './logs/out.log',
      merge_logs: true,
    },
  ],
};