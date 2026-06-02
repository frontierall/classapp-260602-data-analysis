import { chromium } from 'playwright';

const XLSX = '/mnt/d/Github_Frontierall/classapp-260602/data_analysis_260602/data/소상공인매출내역(2021~2026).xlsx';
const CHROME = '/tmp/pw-browsers/chromium-1223/chrome-linux64/chrome';

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewportSize({ width: 1400, height: 900 });

await page.goto('http://localhost:3001');
await page.waitForLoadState('networkidle');
await page.screenshot({ path: '/tmp/ss-menu-before.png' });

// Upload XLSX
await page.$('#file-input').then(el => el.setInputFiles(XLSX));
await page.waitForSelector('text=업로드 완료', { timeout: 30000 });
await page.screenshot({ path: '/tmp/ss-menu-after-upload.png' });

// Check sidebar has new menus
const menuText = await page.textContent('nav');
console.log('Sidebar menus:', menuText?.replace(/\s+/g, ' ').trim());

// Click 시각화
await page.click('button:has-text("데이터 시각화")');
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/ss-visualization.png', fullPage: true });
console.log('Visualization page ok');

// Select 금액 column
await page.selectOption('select:first-of-type', { label: '금액 (연속형)' });
await page.waitForTimeout(1000);
await page.screenshot({ path: '/tmp/ss-viz-histogram.png', fullPage: true });
console.log('Histogram done');

// Click 클리닝
await page.click('button:has-text("데이터 클리닝")');
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/ss-cleaning.png', fullPage: true });
console.log('Cleaning page ok');

// Click 상관관계
await page.click('button:has-text("상관관계 분석")');
await page.waitForTimeout(2000);
await page.screenshot({ path: '/tmp/ss-correlation.png', fullPage: true });
console.log('Correlation page ok');

await browser.close();
console.log('ALL DONE');
