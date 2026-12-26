import { CATEGORIES } from '../data/products.js';
import { ORDER_STATUSES } from '../core/store.js';
import { createElement, formatCurrency } from '../core/utils.js';

let revenueChart = null;
let statusChart = null;
let categoryChart = null;

function destroyCharts() {
  revenueChart?.destroy();
  statusChart?.destroy();
  categoryChart?.destroy();
  revenueChart = null;
  statusChart = null;
  categoryChart = null;
}

function formatShortDayLabel(date) {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function dayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Render fallback accessible summary if Chart.js CDN is unavailable,
 * preserving the <canvas> node so delayed async script loads can still upgrade it.
 */
function renderChartFallback(canvasId, rows) {
  const canvas = document.getElementById(canvasId);
  const parent = canvas?.parentElement;
  if (!canvas || !parent) return;

  canvas.hidden = true;
  let fallbackEl = parent.querySelector('.chart-fallback');
  if (!fallbackEl) {
    fallbackEl = createElement('div', { className: 'chart-fallback' });
    parent.append(fallbackEl);
  }

  const list = createElement('ul', { className: 'mini-list' });
  for (const row of rows) {
    list.append(
      createElement('li', { className: 'mini-row' }, [
        createElement('span', { className: 'mini-row__title', text: row.label }),
        createElement('span', { className: 'mini-row__meta', text: row.value }),
      ])
    );
  }
  fallbackEl.replaceChildren(
    createElement('p', {
      className: 'admin-panel__note',
      text: 'Chart.js visualization unavailable — showing tabular summary.',
    }),
    list
  );
}

function clearChartFallback(canvasId) {
  const canvas = document.getElementById(canvasId);
  const parent = canvas?.parentElement;
  if (!canvas || !parent) return;
  canvas.hidden = false;
  parent.querySelector('.chart-fallback')?.remove();
}

/**
 * Render all 3 Chart.js visualizations with clear distinction between
 * pre-seeded Sample Historical Data (`origin === 'historical'`) and Live Demo Orders (`origin === 'demo-checkout'`).
 */
let chartLoadRetryBound = false;
let chartTimeoutId = null;
let latestOrdersForChart = [];

export function renderAnalyticsCharts(orders) {
  latestOrdersForChart = orders || [];

  if (typeof window.Chart !== 'function' && !chartLoadRetryBound) {
    const chartScript = document.querySelector('script[src*="chart.js"]');
    if (chartScript) {
      chartLoadRetryBound = true;
      chartScript.addEventListener('load', () => {
        clearTimeout(chartTimeoutId);
        renderAnalyticsCharts(latestOrdersForChart);
      }, { once: true });
      chartScript.addEventListener('error', () => {
        clearTimeout(chartTimeoutId);
        renderAnalyticsCharts(latestOrdersForChart);
      }, { once: true });
      chartTimeoutId = setTimeout(() => {
        if (typeof window.Chart !== 'function') {
          renderAnalyticsCharts(latestOrdersForChart);
        }
      }, 2500);
    }
  }

  const activeOrders = latestOrdersForChart.filter((o) => o && o.status !== 'Cancelled');

  // Build 7-day rolling timeline + "Earlier" bucket
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = [{ key: 'earlier', label: 'Earlier Baseline', historical: 0, live: 0 }];
  const dayBucketsMap = new Map();

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(today);
    d.setDate(today.getDate() - offset);
    const k = dayKey(d);
    const bucket = {
      key: k,
      label: offset === 0 ? 'Today' : formatShortDayLabel(d),
      historical: 0,
      live: 0,
    };
    buckets.push(bucket);
    dayBucketsMap.set(k, bucket);
  }

  for (const order of activeOrders) {
    const d = new Date(order.createdAt);
    const k = dayKey(d);
    const target = dayBucketsMap.get(k) || buckets[0];
    if (order.origin === 'demo-checkout') {
      target.live += Number(order.total) || 0;
    } else {
      target.historical += Number(order.total) || 0;
    }
  }

  // Orders by status counts
  const statusCounts = {};
  for (const status of ORDER_STATUSES) {
    statusCounts[status] = orders.filter((o) => o.status === status).length;
  }

  // Revenue by category split by origin
  const catNames = CATEGORIES.map((c) => c.name);
  const catHistorical = Object.fromEntries(catNames.map((n) => [n, 0]));
  const catLive = Object.fromEntries(catNames.map((n) => [n, 0]));

  for (const order of activeOrders) {
    const isLive = order.origin === 'demo-checkout';
    for (const item of order.items || []) {
      const cat = item.category || 'Home & Living';
      if (!(cat in catHistorical)) {
        catHistorical[cat] = 0;
        catLive[cat] = 0;
      }
      const lineRev = (Number(item.unitPrice) || 0) * (Number(item.quantity) || 0);
      if (isLive) catLive[cat] += lineRev;
      else catHistorical[cat] += lineRev;
    }
  }

  if (typeof window.Chart !== 'function') {
    renderChartFallback(
      'chart-revenue-trend',
      buckets.map((b) => ({
        label: b.label,
        value: `Historical ${formatCurrency(b.historical)} • Live ${formatCurrency(b.live)}`,
      }))
    );
    renderChartFallback(
      'chart-order-status',
      ORDER_STATUSES.map((s) => ({ label: s, value: `${statusCounts[s]} orders` }))
    );
    renderChartFallback(
      'chart-category-revenue',
      catNames.map((n) => ({
        label: n,
        value: `Historical ${formatCurrency(catHistorical[n])} • Live ${formatCurrency(catLive[n])}`,
      }))
    );
    return;
  }

  destroyCharts();
  clearChartFallback('chart-revenue-trend');
  clearChartFallback('chart-order-status');
  clearChartFallback('chart-category-revenue');

  const fontConfig = { family: "'Plus Jakarta Sans', system-ui, sans-serif", size: 11 };

  const revCanvas = document.getElementById('chart-revenue-trend');
  if (revCanvas) {
    revenueChart = new window.Chart(revCanvas, {
      type: 'bar',
      data: {
        labels: buckets.map((b) => b.label),
        datasets: [
          {
            label: 'Sample Historical Baseline ($)',
            data: buckets.map((b) => Math.round(b.historical * 100) / 100),
            backgroundColor: '#93a39a',
            borderRadius: 4,
          },
          {
            label: 'Live Demo Checkout Orders ($)',
            data: buckets.map((b) => Math.round(b.live * 100) / 100),
            backgroundColor: '#1b4332',
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: fontConfig, color: '#1c1f1d' } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.y)}`,
            },
          },
        },
        scales: {
          x: { stacked: true, grid: { display: false }, ticks: { font: fontConfig } },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: {
              font: fontConfig,
              callback: (v) => `$${v}`,
            },
          },
        },
      },
    });
  }

  const statusCanvas = document.getElementById('chart-order-status');
  if (statusCanvas) {
    statusChart = new window.Chart(statusCanvas, {
      type: 'doughnut',
      data: {
        labels: ORDER_STATUSES,
        datasets: [
          {
            data: ORDER_STATUSES.map((s) => statusCounts[s]),
            backgroundColor: ['#d97706', '#0284c7', '#6d28d9', '#1b4332', '#9b2c2c'],
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '62%',
        plugins: {
          legend: { position: 'bottom', labels: { font: fontConfig, color: '#1c1f1d', padding: 12 } },
        },
      },
    });
  }

  const catCanvas = document.getElementById('chart-category-revenue');
  if (catCanvas) {
    categoryChart = new window.Chart(catCanvas, {
      type: 'bar',
      data: {
        labels: catNames,
        datasets: [
          {
            label: 'Sample Historical ($)',
            data: catNames.map((n) => Math.round(catHistorical[n] * 100) / 100),
            backgroundColor: '#93a39a',
            borderRadius: 4,
          },
          {
            label: 'Live Demo Orders ($)',
            data: catNames.map((n) => Math.round(catLive[n] * 100) / 100),
            backgroundColor: '#1b4332',
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: fontConfig, color: '#1c1f1d' } },
          tooltip: {
            callbacks: {
              label: (ctx) => `${ctx.dataset.label}: ${formatCurrency(ctx.parsed.x)}`,
            },
          },
        },
        scales: {
          x: {
            stacked: true,
            beginAtZero: true,
            ticks: { font: fontConfig, callback: (v) => `$${v}` },
          },
          y: { stacked: true, grid: { display: false }, ticks: { font: fontConfig } },
        },
      },
    });
  }
}
