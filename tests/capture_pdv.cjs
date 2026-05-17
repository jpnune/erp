const { _electron: electron } = require('@playwright/test');
const path = require('path');

(async () => {
  const electronApp = await electron.launch({
    args: [path.join(__dirname, '../electron/main.cjs')],
  });
  const page = await electronApp.firstWindow();
  
  await page.goto('http://localhost:5173');
  
  // Login if needed
  if (await page.isVisible('#login-input')) {
    await page.fill('#login-input', 'admin');
    await page.fill('#senha-input', 'admin123');
    await page.click('#login-btn');
  }
  
  const tab = process.argv[2] || 'Frente de Caixa';
  await page.click(`nav >> text=${tab}`);
  await page.waitForTimeout(2000); // Wait for animations
  
  const screenshotPath = path.join(__dirname, '../artifacts/screenshot_pdv.png');
  await page.screenshot({ path: screenshotPath });
  console.log(`Screenshot saved to: ${screenshotPath}`);
  
  await electronApp.close();
})();
