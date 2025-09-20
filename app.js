// ============================================
// UI CONTROLLER - API Version for Python Backend
// ============================================

const API_URL = 'http://localhost:5001/api';
let equityChart = null;
let marketData = null;
let lastBacktestResults = null;
let optimizationProgressTimer = null;
let optimizationProgressActive = false;
let optimizationProgressPending = false;

window.addEventListener('DOMContentLoaded', function() {
    console.log('Initializing NQ ORB System v2.0 (Python Backend)...');
    initializeUI();
    initializeChart();
    showStatus('Please upload CSV file (Chicago time format) to begin.', 'warning');
});

function initializeUI() {
    // CSV file upload handler
    document.getElementById('csvFile').addEventListener('change', async function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = async function(event) {
            try {
                const csvText = event.target.result;
                
                // Send CSV to Python backend
                const response = await fetch(`${API_URL}/upload_csv`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'text/plain'
                    },
                    body: csvText
                });
                
                const result = await response.json();
                
                if (result.success) {
                    document.getElementById('dataPoints').textContent = result.dataPoints;
                    document.getElementById('fileStatus').textContent = 
                        `✅ Loaded ${result.dataPoints} trading days from ${file.name}`;
                    document.getElementById('fileStatus').style.color = '#27ae60';
                    
                    // Enable buttons
                    const buttonsToEnable = [
                        'runBacktestBtn',
                        'runOptimizationBtn',
                        'runTestsBtn',
                        'showTradeDetailsBtn',
                        'testDateBtn'
                    ];
                    
                    buttonsToEnable.forEach(btnId => {
                        const btn = document.getElementById(btnId);
                        if (btn) {
                            btn.disabled = false;
                            console.log(`Enabled: ${btnId}`);
                        }
                    });
                    
                    updateYearFilters();
                    showStatus('Data loaded successfully! System ready for testing.', 'success');
                } else {
                    throw new Error(result.error || 'Failed to load data');
                }
                
            } catch (error) {
                document.getElementById('fileStatus').textContent = 
                    `❌ Error: ${error.message}`;
                document.getElementById('fileStatus').style.color = '#e74c3c';
                showStatus('Failed to load CSV: ' + error.message, 'error');
            }
        };
        reader.readAsText(file);
    });

    // 1-minute CSV file upload handler
    document.getElementById('csvFile1min').addEventListener('change', async function(e) {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async function(event) {
            try {
                const csvText = event.target.result;

                // Send CSV to Python backend for 1-minute data
                const response = await fetch(`${API_URL}/upload_csv_1min`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'text/plain'
                    },
                    body: csvText
                });

                const result = await response.json();

                if (result.success) {
                    document.getElementById('fileStatus1min').textContent =
                        `✅ Loaded ${result.dataPoints} trading days (1-minute data) from ${file.name}`;
                    document.getElementById('fileStatus1min').style.color = '#27ae60';

                    showStatus('1-minute data loaded successfully for verification!', 'success');
                } else {
                    throw new Error(result.error || 'Failed to load 1-minute data');
                }

            } catch (error) {
                document.getElementById('fileStatus1min').textContent =
                    `❌ Error: ${error.message}`;
                document.getElementById('fileStatus1min').style.color = '#e74c3c';
                showStatus('Failed to load 1-minute CSV: ' + error.message, 'error');
            }
        };
        reader.readAsText(file);
    });

    // Attach button event listeners
    document.getElementById('runBacktestBtn').addEventListener('click', runBacktest);
    document.getElementById('runOptimizationBtn').addEventListener('click', runOptimizationAsync);
    document.getElementById('runTestsBtn').addEventListener('click', runAllTests);
    document.getElementById('showTradeDetailsBtn').addEventListener('click', showDetailedTrades);
    document.getElementById('resetBtn').addEventListener('click', resetAll);
    document.getElementById('testDateBtn').addEventListener('click', testSpecificDate);
    
    // Stop type handler
    document.getElementById('stopType').addEventListener('change', function() {
        const stopPointsGroup = document.getElementById('stopPointsGroup');
        if (this.value === 'orb') {
            stopPointsGroup.classList.add('disabled');
            document.getElementById('stopPoints').disabled = true;
        } else {
            stopPointsGroup.classList.remove('disabled');
            document.getElementById('stopPoints').disabled = false;
        }
    });

    // Stop Loss Combo handler - show/hide trailing stop points
    document.getElementById('stopLossCombo').addEventListener('change', function() {
        const trailingGroup = document.getElementById('trailingStopPointsGroup');
        const usesTrailing = ['trail', 'trail_cost', 'trail_book50', 'trail_cost_book50'].includes(this.value);

        if (usesTrailing) {
            trailingGroup.style.display = 'block';
        } else {
            trailingGroup.style.display = 'none';
        }
    });

    // Set initial button states
    const buttons = [
        'runBacktestBtn',
        'runOptimizationBtn', 
        'runTestsBtn',
        'showTradeDetailsBtn',
        'testDateBtn'
    ];
    
    buttons.forEach(btnId => {
        const btn = document.getElementById(btnId);
        if (btn) {
            btn.disabled = true;
        }
    });
    
    document.getElementById('fileStatus').textContent = '❌ No data loaded - Please upload a CSV file';
    document.getElementById('fileStatus').style.color = '#e74c3c';
}

async function testSpecificDate() {
    const dateStr = document.getElementById('testDate').value;
    if (!dateStr) {
        showStatus('Please select a date', 'error');
        return;
    }
    
    try {
        const response = await fetch(`${API_URL}/test_date`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ date: dateStr })
        });
        
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.error || 'Failed to test date');
        }
        
        const result = data.result;
        const resultsDiv = document.getElementById('dateTestResults');
        
        if (!result.found) {
            resultsDiv.innerHTML = `<div class="alert error">${result.message}</div>`;
            showStatus(result.message, 'error');
            return;
        }
        
        let html = '<h4>ORB Results for ' + result.date + '</h4>';
        html += '<table class="verification-table">';
        html += '<thead><tr><th>Period</th><th>High</th><th>Low</th><th>Range</th><th>Bars Used</th></tr></thead>';
        html += '<tbody>';
        
        for (const [period, orb] of Object.entries(result.orbResults)) {
            html += '<tr>';
            html += `<td>${period} min</td>`;
            html += `<td>${orb.high.toFixed(2)}</td>`;
            html += `<td>${orb.low.toFixed(2)}</td>`;
            html += `<td>${orb.range.toFixed(2)}</td>`;
            html += `<td>${orb.barsUsed}</td>`;
            html += '</tr>';
        }
        
        html += '</tbody></table>';
        
        // Show first bars
        html += '<h4 style="margin-top: 15px;">First 30 Minutes (Chicago → NY Time):</h4>';
        html += '<table class="verification-table" style="margin-top: 10px;">';
        html += '<thead><tr><th>Bar</th><th>Chicago</th><th>NY</th><th>Open</th><th>High</th><th>Low</th><th>Close</th></tr></thead>';
        html += '<tbody>';
        
        result.firstBars.forEach((bar, idx) => {
            html += '<tr>';
            html += `<td>${idx + 1}</td>`;
            html += `<td>${bar.chicagoTime}</td>`;
            html += `<td>${bar.nyTime}</td>`;
            html += `<td>${bar.open.toFixed(2)}</td>`;
            html += `<td>${bar.high.toFixed(2)}</td>`;
            html += `<td>${bar.low.toFixed(2)}</td>`;
            html += `<td>${bar.close.toFixed(2)}</td>`;
            html += '</tr>';
        });
        
        html += '</tbody></table>';
        
        resultsDiv.innerHTML = html;
        showStatus(`ORB calculated for ${dateStr}`, 'success');
        
    } catch (error) {
        showStatus('Error testing date: ' + error.message, 'error');
    }
}

async function runAllTests() {
    showStatus('Running comprehensive test suite...', 'loading');
    
    try {
        const response = await fetch(`${API_URL}/run_tests`);
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.error || 'Failed to run tests');
        }
        
        const testResults = data.testResults;
        const panel = document.getElementById('testResultsPanel');
        const resultsDiv = document.getElementById('testResults');
        
        let html = '';
        let passCount = 0;
        let totalCount = testResults.length;
        
        testResults.forEach(result => {
            html += `<div class="test-result ${result.pass ? 'pass' : 'fail'}">`;
            html += `<span class="test-name">${result.name}</span>`;
            html += `<span class="test-status ${result.pass ? 'pass' : 'fail'}">`;
            html += result.pass ? '✓ PASS' : '✗ FAIL';
            html += '</span></div>';
            if (!result.pass) {
                html += `<div style="padding: 5px 10px; color: #666; font-size: 12px;">${result.message}</div>`;
            }
            if (result.pass) passCount++;
        });
        
        resultsDiv.innerHTML = html;
        
        const summaryText = `${passCount} / ${totalCount} tests passed`;
        document.getElementById('testSummary').textContent = summaryText;
        document.getElementById('testSummary').style.color = 
            passCount === totalCount ? '#28a745' : '#dc3545';
        
        panel.style.display = 'block';
        
        const status = passCount === totalCount 
            ? 'All tests passed! System functioning correctly.' 
            : `${totalCount - passCount} test(s) failed. Check results above.`;
        showStatus(status, passCount === totalCount ? 'success' : 'error');
        
    } catch (error) {
        showStatus('Error running tests: ' + error.message, 'error');
    }
}

async function updateYearFilters() {
    try {
        const response = await fetch(`${API_URL}/get_years`);
        const data = await response.json();
        
        if (!data.success) {
            return;
        }
        
        const years = data.years;
        const yearFilters = document.getElementById('yearFilters');
        
        yearFilters.innerHTML = '<button class="year-btn active" data-year="all">All Years</button>';
        
        years.forEach(year => {
            const btn = document.createElement('button');
            btn.className = 'year-btn';
            btn.dataset.year = year;
            btn.textContent = year;
            btn.addEventListener('click', async function() {
                document.querySelectorAll('.year-btn').forEach(b => b.classList.remove('active'));
                this.classList.add('active');
                
                // Update selected year on backend
                await fetch(`${API_URL}/set_year`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ year: this.dataset.year })
                });
                
                document.getElementById('testPeriod').textContent = this.dataset.year;
                showStatus(`Selected: ${this.dataset.year}`, 'success');
            });
            yearFilters.appendChild(btn);
        });
    } catch (error) {
        console.error('Error updating year filters:', error);
    }
}

async function runBacktest() {
    showStatus('Running backtest with accurate entry logic...', 'loading');
    
    try {
        const params = getParameters();
        
        const response = await fetch(`${API_URL}/backtest`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(params)
        });
        
        const data = await response.json();
        
        if (!data.success) {
            throw new Error(data.error || 'Backtest failed');
        }
        
        const results = data.results;
        const metrics = data.metrics;
        
        // Store results for detailed view
        lastBacktestResults = {
            trades: results.trades,
            params: params
        };
        
        console.log('Backtest results:', {
            totalPoints: metrics.totalPoints.toFixed(2),
            trades: metrics.totalTrades,
            winners: metrics.winners,
            losers: metrics.losers,
            winRate: metrics.winRate.toFixed(1) + '%',
            reversed: params.reverseTrades
        });
        
        updateMetrics(metrics);
        updateChart(results);
        
        const reverseNote = params.reverseTrades ? ' [REVERSED]' : '';
        showStatus(`Result: ${metrics.totalPoints.toFixed(1)} pts (${metrics.dailyAvg.toFixed(2)} pts/day)${reverseNote}`, 
                  metrics.totalPoints >= 0 ? 'success' : 'error');
    } catch (error) {
        console.error('Backtest error:', error);
        showStatus('Error during backtest: ' + error.message, 'error');
    }
}

function showDetailedTrades() {
    if (!lastBacktestResults) {
        showStatus('Please run a backtest first', 'warning');
        return;
    }
    
    const trades = lastBacktestResults.trades;
    const params = lastBacktestResults.params;
    
    let html = '<strong>📋 DETAILED TRADE REPORT</strong><br><br>';
    html += '<strong>Strategy Parameters:</strong><br>';
    html += `- ORB Period: ${params.orbPeriod} minutes<br>`;
    html += `- Stop Type: ${params.stopType}<br>`;
    if (params.stopType === 'fixed') {
        html += `- Stop Points: ${params.stopPoints}<br>`;
    }
    html += `- Target Points: ${params.targetPoints}<br>`;
    html += `- Entry Delay: ${params.entryDelay} bars (entry on bar ${params.entryDelay + 1} after signal)<br>`;
    html += `- Reverse Trades: ${params.reverseTrades ? 'ENABLED' : 'DISABLED'}<br><br>`;
    
    html += `<strong>Total Trades: ${trades.length}</strong><br><br>`;
    
    // Create detailed table
    html += '<table class="trade-details-table">';
    html += '<thead><tr>';
    html += '<th>#</th>';
    html += '<th>Date</th>';
    html += '<th>ORB H</th>';
    html += '<th>ORB L</th>';
    html += '<th>Signal Time</th>';
    html += '<th>Entry Time</th>';
    html += '<th>Type</th>';
    html += '<th>Entry Type</th>';
    html += '<th>Breakout</th>';
    html += '<th>Entry</th>';
    html += '<th>Stop</th>';
    html += '<th>Target</th>';
    html += '<th>Exit</th>';
    html += '<th>Exit Time</th>';
    html += '<th>Reason</th>';
    html += '<th>Points</th>';
    html += '</tr></thead><tbody>';
    
    trades.forEach((trade, idx) => {
        const rowClass = trade.points > 0 ? 'trade-win' : 'trade-loss';
        
        html += `<tr class="${rowClass}">`;
        html += `<td>${idx + 1}</td>`;
        html += `<td>${trade.date}</td>`;
        html += `<td>${trade.orbHigh.toFixed(2)}</td>`;
        html += `<td>${trade.orbLow.toFixed(2)}</td>`;
        html += `<td>${trade.signalTime}</td>`;
        html += `<td>${trade.entryTime}</td>`;
        html += `<td><strong>${trade.type.toUpperCase()}</strong></td>`;
        html += `<td><strong>${(trade.entryPriceType || 'close').toUpperCase()}</strong></td>`;
        html += `<td><strong>${(trade.breakoutType || 'close').toUpperCase()}</strong></td>`;
        html += `<td>${trade.entry.toFixed(2)}</td>`;
        html += `<td>${trade.stop.toFixed(2)}</td>`;
        html += `<td>${trade.target.toFixed(2)}</td>`;
        html += `<td>${trade.exit.toFixed(2)}</td>`;
        html += `<td>${trade.exitTime}</td>`;
        html += `<td>${trade.exitReason || trade.reason || 'N/A'}</td>`;
        html += `<td class="${trade.points >= 0 ? 'positive' : 'negative'}">`;
        html += `${trade.points >= 0 ? '+' : ''}${trade.points.toFixed(2)}</td>`;
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    
    html += `<br><em>Showing all ${trades.length} trades</em>`;
    
    document.getElementById('debugInfo').innerHTML = html;
    document.getElementById('debugInfo').style.display = 'block';
    
    showStatus('Showing detailed trade report', 'success');
}

function getParameters() {
    const stopCombo = document.getElementById('stopLossCombo').value;

    // Map stop loss combo to individual features
    const trailingStop = ['trail', 'trail_cost', 'trail_book50', 'trail_cost_book50'].includes(stopCombo);
    const moveStopToCost = ['cost', 'trail_cost', 'cost_book50', 'trail_cost_book50'].includes(stopCombo);
    const stopBehind2Candles = ['behind2'].includes(stopCombo);
    const book50Percent = ['book50', 'trail_book50', 'cost_book50', 'trail_cost_book50'].includes(stopCombo);

    return {
        orbPeriod: parseInt(document.getElementById('orbPeriod').value),
        stopType: document.getElementById('stopType').value,
        stopPoints: document.getElementById('stopType').value === 'fixed'
            ? parseInt(document.getElementById('stopPoints').value) : 0,
        targetPoints: parseInt(document.getElementById('targetPoints').value),
        entryDelay: parseInt(document.getElementById('entryDelay').value),
        timeFilter: document.getElementById('timeFilter').value,
        maxTradesPerDay: parseInt(document.getElementById('maxTradesPerDay').value),
        reverseTrades: document.getElementById('reverseTrades').checked,
        entryPriceType: document.getElementById('entryPriceType').value,
        breakoutType: document.getElementById('breakoutType').value,
        stopLossCombo: stopCombo,
        trailingStop: trailingStop,
        stopBehind2Candles: stopBehind2Candles,
        moveStopToCost: moveStopToCost,
        book50Percent: book50Percent,
        book50AtPoints: 15,
        trailingStopPoints: parseInt(document.getElementById('trailingStopPoints').value)
    };
}

function updateMetrics(metrics) {
    document.getElementById('netPoints').textContent = 
        metrics.totalPoints >= 0 ? `+${metrics.totalPoints.toFixed(1)}` : metrics.totalPoints.toFixed(1);
    document.getElementById('netPoints').className = 
        metrics.totalPoints >= 0 ? 'metric-value positive' : 'metric-value negative';
    document.getElementById('netDollars').textContent = 
        `$${(metrics.totalPoints * 20).toLocaleString()}`;
    
    document.getElementById('dailyPoints').textContent = 
        metrics.dailyAvg >= 0 ? `+${metrics.dailyAvg.toFixed(2)}` : metrics.dailyAvg.toFixed(2);
    document.getElementById('dailyPoints').className = 
        metrics.dailyAvg >= 0 ? 'metric-value positive' : 'metric-value negative';
    document.getElementById('dailyDollars').textContent = 
        `$${(metrics.dailyAvg * 20).toFixed(0)}/day`;
    
    document.getElementById('winRate').textContent = `${metrics.winRate.toFixed(1)}%`;
    document.getElementById('winLoss').textContent = `W:${metrics.winners} L:${metrics.losers}`;
    document.getElementById('avgWin').textContent = `+${metrics.avgWin.toFixed(1)}`;
    document.getElementById('avgLoss').textContent = `-${metrics.avgLoss.toFixed(1)}`;
    document.getElementById('maxDD').textContent = `-${metrics.maxDD.toFixed(1)}`;
    document.getElementById('profitFactor').textContent = metrics.profitFactor.toFixed(2);
    document.getElementById('sharpe').textContent = metrics.sharpe.toFixed(2);
    document.getElementById('totalTrades').textContent = metrics.totalTrades;
}

function initializeChart() {
    const ctx = document.getElementById('equityChart').getContext('2d');
    equityChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Cumulative Points',
                data: [],
                borderColor: '#1e3c72',
                backgroundColor: 'rgba(30, 60, 114, 0.1)',
                borderWidth: 2,
                fill: true
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { display: true } },
            scales: {
                y: {
                    title: { display: true, text: 'Points' }
                }
            }
        }
    });
}

function updateChart(results) {
    equityChart.data.labels = results.equityCurve.map((_, i) => `Day ${i}`);
    equityChart.data.datasets[0].data = results.equityCurve;
    equityChart.update();
}

function resetAll() {
    document.getElementById('verificationPanel').style.display = 'none';
    document.getElementById('testResultsPanel').style.display = 'none';
    document.getElementById('optimizationStats').style.display = 'none';
    document.getElementById('progressContainer').style.display = 'none';
    document.getElementById('debugInfo').style.display = 'none';
    document.getElementById('dateTestResults').innerHTML = '';
    document.getElementById('resultsBody').innerHTML = '';
    
    const emptyMetrics = {
        totalPoints: 0,
        dailyAvg: 0,
        winRate: 0,
        avgWin: 0,
        avgLoss: 0,
        maxDD: 0,
        profitFactor: 0,
        sharpe: 0,
        totalTrades: 0,
        winners: 0,
        losers: 0
    };
    
    updateMetrics(emptyMetrics);
    equityChart.data.labels = [];
    equityChart.data.datasets[0].data = [];
    equityChart.update();
    lastBacktestResults = null;
    showStatus('System reset', 'success');
}

function showStatus(message, type) {
    const element = document.getElementById('status');
    element.textContent = message;
    element.className = `status show ${type}`;
    if (type !== 'loading') {
        setTimeout(() => element.classList.remove('show'), 5000);
    }
}

function updateOptimizationProgressUI(progress) {
    if (!progress) return;

    if (!optimizationProgressActive && !progress.running) {
        return;
    }

    const percentage = Math.max(0, Math.min(100, progress.percentage ?? (progress.current / Math.max(1, progress.total) * 100)));
    const current = progress.current ?? 0;
    const total = progress.total ?? 0;
    const successRate = progress.success_rate ?? 0;
    const etaSeconds = progress.estimated_remaining ?? 0;

    document.getElementById('progressBar').style.width = `${percentage.toFixed(1)}%`;
    document.getElementById('progressText').textContent = `${percentage.toFixed(1)}%`;

    let etaText = 'Estimating...';
    if (!progress.running && percentage >= 100) {
        etaText = 'Complete';
    } else if (etaSeconds > 0) {
        etaText = `ETA ${Math.max(0, etaSeconds).toFixed(1)}s`;
    }
    const baseStatus = `Processed ${current}/${total} (Success ${successRate.toFixed(1)}%)`;
    document.getElementById('progressStatus').textContent = total ? `${baseStatus} • ${etaText}` : 'Preparing optimization...';

    // Update summary tiles live when available
    document.getElementById('strategiesTested').textContent = total || current || '0';
}

async function pollOptimizationProgress(force = false) {
    if (!optimizationProgressActive && !force) return;
    if (optimizationProgressPending) return;

    optimizationProgressPending = true;
    try {
        const response = await fetch(`${API_URL}/optimization_progress`);
        if (!response.ok) return;

        const data = await response.json();
        if (!data.success) return;

        const progress = data.progress || {};
        updateOptimizationProgressUI(progress);

        if (!progress.running) {
            stopOptimizationProgressPolling(false);
        }
    } catch (error) {
        console.error('Progress polling error:', error);
    } finally {
        optimizationProgressPending = false;
    }
}

function startOptimizationProgressPolling() {
    if (optimizationProgressActive) return;
    optimizationProgressActive = true;
    pollOptimizationProgress(true);
    optimizationProgressTimer = setInterval(() => pollOptimizationProgress(false), 800);
}

function stopOptimizationProgressPolling(triggerFinalFetch = true) {
    optimizationProgressActive = false;
    if (optimizationProgressTimer) {
        clearInterval(optimizationProgressTimer);
        optimizationProgressTimer = null;
    }
    if (triggerFinalFetch) {
        pollOptimizationProgress(true);
    }
}

// OPTIMIZATION FUNCTIONS
async function runOptimizationAsync() {
    showStatus('Starting optimization...', 'loading');
    document.getElementById('optimizationStats').style.display = 'block';
    document.getElementById('progressContainer').style.display = 'block';
    
    // Reset progress
    document.getElementById('progressBar').style.width = '0%';
    document.getElementById('progressText').textContent = '0%';
    document.getElementById('strategiesTested').textContent = '0';
    document.getElementById('strategiesShown').textContent = '0';
    document.getElementById('profitableCount').textContent = '0';
    document.getElementById('bestDaily').textContent = '0.00';
    
    // Disable buttons
    document.getElementById('runBacktestBtn').disabled = true;
    document.getElementById('runOptimizationBtn').disabled = true;

    try {
        const findWorst = document.getElementById('reverseOptimization').checked;
        const reverseTrades = document.getElementById('reverseTrades').checked;
        document.getElementById('progressStatus').textContent = 'Initializing optimization...';
        startOptimizationProgressPolling();
        
        // Collect fixed parameters
        const params = getParameters();
        const fixedParams = {
            orbPeriod: document.getElementById('fixOrbPeriod').checked ? params.orbPeriod : null,
            stopType: document.getElementById('fixStopType').checked ? params.stopType : null,
            stopPoints: document.getElementById('fixStopPoints').checked ? params.stopPoints : null,
            targetPoints: document.getElementById('fixTargetPoints').checked ? params.targetPoints : null,
            entryDelay: document.getElementById('fixEntryDelay').checked ? params.entryDelay : null,
            breakoutType: document.getElementById('fixBreakoutType').checked ? params.breakoutType : null,
            entryPriceType: document.getElementById('fixEntryPriceType').checked ? params.entryPriceType : null,
            stopLossCombo: document.getElementById('fixStopLossCombo').checked ? params.stopLossCombo : null,
            trailingStopPoints: document.getElementById('fixTrailingStopPoints').checked ? params.trailingStopPoints : null
        };

        const response = await fetch(`${API_URL}/optimize`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                findWorst: findWorst,
                reverseTrades: reverseTrades,
                fixedParams: fixedParams,
                useParallel: true
            })
        });
        
        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Optimization failed');
        }
        
        const optimization = data.results;

        stopOptimizationProgressPolling(false);
        document.getElementById('progressBar').style.width = '100%';
        document.getElementById('progressText').textContent = '100%';

        // Robust statistics display with error checking
        try {
            const processedCount = optimization.processedCount || optimization.totalTests || 0;
            const elapsedSeconds = optimization.elapsedSeconds || 0;

            document.getElementById('strategiesTested').textContent = processedCount;
            document.getElementById('strategiesShown').textContent = optimization.shownCount || '0';
            document.getElementById('profitableCount').textContent = optimization.profitableCount || '0';

            if (optimization.results && optimization.results.length > 0) {
                const bestResult = optimization.results[0];
                if (bestResult && bestResult.metrics && typeof bestResult.metrics.dailyAvg === 'number') {
                    document.getElementById('bestDaily').textContent =
                        (bestResult.metrics.dailyAvg >= 0 ? '+' : '') + bestResult.metrics.dailyAvg.toFixed(2);
                } else {
                    document.getElementById('bestDaily').textContent = '0.00';
                }
            } else {
                document.getElementById('bestDaily').textContent = '0.00';
            }

            console.log('Optimization results:', {
                totalTests: optimization.totalTests,
                shownCount: optimization.shownCount,
                profitableCount: optimization.profitableCount,
                resultsLength: optimization.results ? optimization.results.length : 0,
                elapsedSeconds: optimization.elapsedSeconds,
                processedCount: optimization.processedCount,
                failedCount: optimization.failedCount
            });

            document.getElementById('progressStatus').textContent =
                `Optimization complete in ${elapsedSeconds ? elapsedSeconds.toFixed(2) : '0.00'}s (processed ${processedCount} combinations)`;
            const reverseNote = reverseTrades ? ' [WITH REVERSE TRADES]' : '';
            showStatus(`Optimization complete in ${elapsedSeconds ? elapsedSeconds.toFixed(2) : '0.00'}s across ${processedCount} combinations${reverseNote}. Found ${optimization.shownCount} strategies with 100+ trades.`, 'success');
        } catch (statsError) {
            console.error('Error updating optimization statistics:', statsError);
            document.getElementById('strategiesTested').textContent = '0';
            document.getElementById('strategiesShown').textContent = '0';
            document.getElementById('profitableCount').textContent = '0';
            document.getElementById('bestDaily').textContent = '0.00';
            document.getElementById('progressStatus').textContent = 'Optimization complete (results unavailable).';
        }

        updateOptimizationTable(optimization.results);
        
        // Update table title
        document.getElementById('resultsTableTitle').textContent = 
            findWorst ? 'Worst Performing Strategies (100+ Trades Only)' : 
            'Best Performing Strategies (100+ Trades Only)';
        
        setTimeout(() => {
            document.getElementById('progressContainer').style.display = 'none';
        }, 2000);
        
    } catch (error) {
        console.error('Optimization error:', error);
        document.getElementById('progressStatus').textContent = 'Optimization failed.';
        showStatus('Error during optimization: ' + error.message, 'error');
    } finally {
        stopOptimizationProgressPolling(false);
        document.getElementById('runBacktestBtn').disabled = false;
        document.getElementById('runOptimizationBtn').disabled = false;
    }
}

function updateOptimizationTable(results) {
    const tbody = document.getElementById('resultsBody');
    tbody.innerHTML = '';

    if (!results || results.length === 0) {
        tbody.innerHTML = '<tr><td colspan="16" style="text-align: center;">No strategies found with 100+ trades</td></tr>';
        return;
    }

    console.log(`Updating optimization table with ${results.length} results`);
    
    results.forEach((r, i) => {
        const row = tbody.insertRow();
        
        row.innerHTML = `
            <td>${i + 1}</td>
            <td>${r.params.orbPeriod}m</td>
            <td>${r.params.stopType.toUpperCase()}</td>
            <td>${r.params.stopType === 'orb' ? 'ORB' : r.params.stopPoints}</td>
            <td>${r.params.targetPoints}</td>
            <td>${r.params.entryDelay}</td>
            <td>${r.params.maxTradesPerDay}</td>
            <td><strong>${r.params.stopLossCombo || 'basic'}</strong></td>
            <td class="${r.metrics.totalPoints >= 0 ? 'positive' : 'negative'}">
                ${r.metrics.totalPoints >= 0 ? '+' : ''}${r.metrics.totalPoints.toFixed(1)}
            </td>
            <td class="${r.metrics.dailyAvg >= 0 ? 'positive' : 'negative'}">
                ${r.metrics.dailyAvg >= 0 ? '+' : ''}${r.metrics.dailyAvg.toFixed(2)}
            </td>
            <td>${r.metrics.winRate.toFixed(1)}%</td>
            <td>${r.metrics.avgWin.toFixed(1)}</td>
            <td>${r.metrics.avgLoss.toFixed(1)}</td>
            <td>${r.metrics.profitFactor.toFixed(2)}</td>
            <td>${r.metrics.maxDD.toFixed(1)}</td>
            <td><strong>${r.metrics.totalTrades}</strong></td>
        `;
        
        // Make row clickable to load parameters
        row.style.cursor = 'pointer';
        row.onclick = () => {
            // Load parameters into the form
            document.getElementById('orbPeriod').value = r.params.orbPeriod;
            document.getElementById('stopType').value = r.params.stopType;
            if (r.params.stopType === 'fixed') {
                document.getElementById('stopPoints').value = r.params.stopPoints;
                document.getElementById('stopPoints').disabled = false;
            } else {
                document.getElementById('stopPoints').disabled = true;
            }
            document.getElementById('targetPoints').value = r.params.targetPoints;
            document.getElementById('entryDelay').value = r.params.entryDelay;
            document.getElementById('timeFilter').value = r.params.timeFilter;
            document.getElementById('maxTradesPerDay').value = r.params.maxTradesPerDay || 2;
            document.getElementById('reverseTrades').checked = r.params.reverseTrades;
            document.getElementById('entryPriceType').value = r.params.entryPriceType || 'close';
            document.getElementById('breakoutType').value = r.params.breakoutType || 'close';
            document.getElementById('stopLossCombo').value = r.params.stopLossCombo || 'basic';

            // Set trailing stop points and show/hide the control
            document.getElementById('trailingStopPoints').value = r.params.trailingStopPoints || 15;
            const trailingGroup = document.getElementById('trailingStopPointsGroup');
            const usesTrailing = ['trail', 'trail_cost', 'trail_book50', 'trail_cost_book50'].includes(r.params.stopLossCombo || 'basic');
            trailingGroup.style.display = usesTrailing ? 'block' : 'none';

            showStatus('Parameters loaded from optimization. Click "Run Backtest" to verify.', 'success');
            
            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };
    });
}
