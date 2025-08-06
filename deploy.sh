#!/bin/bash

echo "🚀 InfluAI Deployment Script"
echo "=============================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if vercel CLI is installed
if ! command -v vercel &> /dev/null; then
    echo -e "${YELLOW}Vercel CLI not found. Installing...${NC}"
    npm install -g vercel
fi

# Build the project first
echo -e "${YELLOW}Building the project...${NC}"
npm run build

if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ Build successful!${NC}"
else
    echo -e "${RED}❌ Build failed. Please fix errors before deploying.${NC}"
    exit 1
fi

# Run linting
echo -e "${YELLOW}Running linter...${NC}"
npm run lint

# Deploy to Vercel
echo -e "${YELLOW}Deploying to Vercel...${NC}"
vercel --prod

echo ""
echo -e "${GREEN}🎉 Deployment complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Visit your deployed app"
echo "2. Add environment variables in Vercel dashboard if not done already"
echo "3. Test all API integrations using the API Test panel"
echo "4. Create your first persona and generate content!"
echo ""
echo "Need help? Check DEPLOYMENT.md for detailed instructions."