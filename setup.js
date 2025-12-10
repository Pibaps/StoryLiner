#!/usr/bin/env node

/**
 * StoryLiner Quick Setup Script
 * This script helps set up the development environment
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

function question(query) {
  return new Promise(resolve => rl.question(query, resolve));
}

async function main() {
  console.log('\n🎮 StoryLiner - Quick Setup\n');
  console.log('This script will help you configure your development environment.\n');

  // Check if .env already exists
  const envPath = path.join(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const overwrite = await question('.env file already exists. Overwrite? (y/N): ');
    if (overwrite.toLowerCase() !== 'y') {
      console.log('Setup cancelled.');
      rl.close();
      return;
    }
  }

  console.log('\n--- API Configuration ---\n');
  console.log('For local development, you can use a mock API or deploy a serverless function.');
  console.log('Options:');
  console.log('1. Local mock (for frontend testing without real AI)');
  console.log('2. Cloudflare Workers (recommended for production)');
  console.log('3. Netlify Functions');
  console.log('4. Vercel Functions');
  console.log('5. Custom endpoint\n');

  const choice = await question('Choose an option (1-5): ');

  let apiEndpoint = '/api/turn';
  
  switch(choice.trim()) {
    case '1':
      apiEndpoint = '/api/turn';
      console.log('\n✅ Using local endpoint. You\'ll need to create a mock API or deploy your function.');
      break;
    case '2':
      const workerUrl = await question('Enter your Cloudflare Worker URL: ');
      apiEndpoint = workerUrl.trim();
      break;
    case '3':
      console.log('\n✅ Using Netlify Functions. Endpoint will be /.netlify/functions/turn');
      apiEndpoint = '/.netlify/functions/turn';
      break;
    case '4':
      console.log('\n✅ Using Vercel Functions. Endpoint will be /api/turn');
      apiEndpoint = '/api/turn';
      break;
    case '5':
      const customUrl = await question('Enter your custom API endpoint: ');
      apiEndpoint = customUrl.trim();
      break;
    default:
      console.log('\n⚠️  Invalid choice, using default (/api/turn)');
  }

  // Create .env file
  const envContent = `# StoryLiner Environment Configuration
# Generated on ${new Date().toISOString()}

# API endpoint for the LLM serverless function
VITE_API_ENDPOINT=${apiEndpoint}
`;

  fs.writeFileSync(envPath, envContent);
  console.log('\n✅ Created .env file');

  console.log('\n--- Next Steps ---\n');
  console.log('1. If you haven\'t already, run: npm install');
  console.log('2. Start the development server: npm run dev');
  console.log('3. Deploy your serverless function (see API_SETUP.md for details)');
  console.log('4. Update .env with your deployed function URL if needed\n');
  console.log('📚 For detailed instructions, see:');
  console.log('   - GETTING_STARTED.md');
  console.log('   - API_SETUP.md');
  console.log('   - IMPLEMENTATION.md\n');
  console.log('🎮 Happy gaming!\n');

  rl.close();
}

main().catch(err => {
  console.error('Error:', err);
  rl.close();
  process.exit(1);
});
