# Deployment Guide

## Quick Start with Docker

1. **Copy environment file**
   ```bash
   cp env.example .env
   ```

2. **Edit `.env`** with your configuration

3. **Start services**
   ```bash
   docker-compose up -d
   ```

4. **Check logs**
   ```bash
   docker-compose logs -f app
   ```

## Manual Deployment

### 1. Server Setup

**Ubuntu/Debian:**
```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MongoDB
wget -qO - https://www.mongodb.org/static/pgp/server-7.0.asc | sudo apt-key add -
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt-get update
sudo apt-get install -y mongodb-org

# Install Redis
sudo apt-get install -y redis-server
```

### 2. Application Deployment

```bash
# Clone repository
git clone <repository-url>
cd express-backend

# Install dependencies
npm install --production

# Set environment variables
cp env.example .env
nano .env  # Edit with your values

# Start with PM2
npm install -g pm2
pm2 start bin/www --name chat-backend
pm2 save
pm2 startup
```

### 3. Nginx Configuration

Create `/etc/nginx/sites-available/chat-backend`:

```nginx
upstream chat_backend {
    server localhost:3000;
}

server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://chat_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /socket.io/ {
        proxy_pass http://chat_backend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Enable site:
```bash
sudo ln -s /etc/nginx/sites-available/chat-backend /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

### 4. SSL with Let's Encrypt

```bash
sudo apt-get install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## Cloud Deployment

### AWS (EC2 + RDS + ElastiCache)

1. **Launch EC2 instance** (t3.medium or larger)
2. **Create RDS MongoDB** (or use DocumentDB)
3. **Create ElastiCache Redis** cluster
4. **Set up S3 bucket** for media storage
5. **Configure security groups** to allow:
   - Port 3000 from load balancer
   - MongoDB port from app server
   - Redis port from app server
6. **Deploy application** using CodeDeploy or manual deployment

### Google Cloud Platform

1. **Create Compute Engine instance**
2. **Set up Cloud MongoDB** (Atlas or self-hosted)
3. **Create Memorystore** for Redis
4. **Set up Cloud Storage** bucket
5. **Configure load balancer** with SSL
6. **Deploy** using Cloud Build or manual

### Heroku

```bash
# Install Heroku CLI
heroku login

# Create app
heroku create your-chat-app

# Add MongoDB addon
heroku addons:create mongolab:sandbox

# Add Redis addon
heroku addons:create heroku-redis:hobby-dev

# Set environment variables
heroku config:set JWT_SECRET=your-secret
heroku config:set AWS_ACCESS_KEY_ID=your-key
heroku config:set AWS_SECRET_ACCESS_KEY=your-secret
heroku config:set AWS_S3_BUCKET_NAME=your-bucket

# Deploy
git push heroku main
```

### DigitalOcean

1. **Create Droplet** (Ubuntu 22.04, 2GB RAM minimum)
2. **Follow manual deployment steps**
3. **Set up managed MongoDB** (optional)
4. **Set up managed Redis** (optional)
5. **Configure firewall** rules

## CI/CD Pipeline

### GitHub Actions Example

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Setup Node.js
        uses: actions/setup-node@v2
        with:
          node-version: '18'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Deploy to server
        uses: appleboy/ssh-action@master
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.SSH_KEY }}
          script: |
            cd /path/to/app
            git pull
            npm install --production
            pm2 restart chat-backend
```

## Monitoring

### PM2 Monitoring

```bash
pm2 monit
pm2 logs chat-backend
```

### Application Monitoring

Consider using:
- **New Relic** - APM monitoring
- **DataDog** - Infrastructure monitoring
- **Sentry** - Error tracking
- **CloudWatch** (AWS) - Logs and metrics

### Health Checks

The application includes a health check endpoint:
```
GET /health
```

Set up monitoring to ping this endpoint regularly.

## Backup Strategy

### MongoDB Backup

```bash
# Create backup
mongodump --uri="mongodb://localhost:27017/chat-app" --out=/backup/$(date +%Y%m%d)

# Restore backup
mongorestore --uri="mongodb://localhost:27017/chat-app" /backup/20240101
```

### Automated Backups

Set up cron job:
```bash
0 2 * * * /usr/bin/mongodump --uri="mongodb://localhost:27017/chat-app" --out=/backup/$(date +\%Y\%m\%d) --gzip
```

## Scaling

### Horizontal Scaling

1. **Load Balancer**: Use Nginx or AWS ELB
2. **Multiple Instances**: Run multiple app instances
3. **Redis Adapter**: Use Socket.IO Redis adapter for multi-server support
4. **Database Replication**: Set up MongoDB replica sets

### Vertical Scaling

- Increase server resources (CPU, RAM)
- Optimize database queries
- Use connection pooling
- Implement caching strategies

## Security Checklist

- [ ] Change all default secrets
- [ ] Enable MongoDB authentication
- [ ] Enable Redis AUTH
- [ ] Use HTTPS/SSL
- [ ] Configure firewall rules
- [ ] Set up rate limiting
- [ ] Enable CORS properly
- [ ] Regular security updates
- [ ] Monitor for vulnerabilities
- [ ] Set up log rotation
- [ ] Configure backup strategy

## Troubleshooting

### Application won't start
- Check MongoDB connection
- Check Redis connection
- Verify environment variables
- Check port availability

### High memory usage
- Check for memory leaks
- Increase server RAM
- Optimize database queries
- Clear Redis cache

### Slow performance
- Check database indexes
- Optimize queries
- Increase Redis cache
- Scale horizontally

### WebSocket connection issues
- Check Nginx configuration
- Verify CORS settings
- Check firewall rules
- Verify JWT token

