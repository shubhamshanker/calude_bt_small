# NQ ORB Trading System v2.0

## Overview
Professional-grade Opening Range Breakout (ORB) trading system for NQ futures with comprehensive backtesting, optimization, and real-time analysis capabilities.

## Key Features
- **Accurate ORB Calculation**: Precise high/low detection for any time period
- **Realistic Entry Logic**: Trades execute on NEXT bar after signal (no future peeking)
- **Time Zone Handling**: Automatic Chicago → NY time conversion
- **Strategy Optimization**: Test 500+ parameter combinations automatically
- **Parallel Optimization**: Multi-core execution with real-time progress tracking
- **Trade Reversal**: Flip direction and swap TP/SL for inverse strategies
- **Statistical Filtering**: Only shows strategies with 100+ trades
- **Date-Specific Testing**: Verify ORB calculations for any trading day

## System Architecture

### Frontend (HTML + JavaScript)
- `index.html`: Main UI with all styling
- `app.js`: UI controller with API integration
- Chart.js for equity curve visualization

### Backend (Python Flask)
- `trading_engine.py`: Core trading logic and calculations
- RESTful API endpoints for all operations
- Pandas/NumPy for data processing

## Installation

### Requirements
```bash
pip install flask flask-cors pandas numpy numba
```
Optional verification tools:
```bash
pip install requests
```

### Setup
1. Clone/download all files to a directory
2. Start Python backend:
   ```bash
   python trading_engine.py
   ```
3. Open `index.html` in browser
4. Upload CSV data file to begin

## CSV Data Format
```
DateTime, Open, High, Low, Close, Volume
2025-01-02 08:30:00, 21792.98, 21818.76, 21708.76, 21710.03, 1000
```
- **Time Zone**: Chicago Time (CT)
- **Bar Size**: 5-minute bars
- **Market Hours**: 8:30 AM - 3:00 PM CT

## Trading Logic

### Entry Rules
1. **ORB Period**: Calculate high/low for first N minutes (5/10/15/20/30)
2. **Breakout Signal**: Close > ORB High (Long) or Close < ORB Low (Short)
3. **Entry Execution**: Enter at close of NEXT bar after signal
4. **One Trade Per Day**: Maximum one position per trading day

### Exit Rules
- **Take Profit**: Fixed points from entry
- **Stop Loss**: Fixed points OR ORB opposite level
- **End of Day**: Close position at market close

### Trade Reversal Mode
When enabled:
- Long signals become Short positions
- Short signals become Long positions
- Original TP becomes Stop Loss
- Original SL becomes Take Profit

## Strategy Parameters

| Parameter | Options | Description |
|-----------|---------|-------------|
| ORB Period | 5, 10, 15, 20, 30 min | Opening range duration |
| Stop Type | Fixed, ORB | Stop loss method |
| Stop Points | 10-50 pts | Fixed stop distance |
| Target Points | 10-60 pts | Take profit distance |
| Entry Delay | 0-2 bars | Bars to wait after signal |
| Time Filter | All, Morning, Midday | Trading hours filter |
| ORB Range | Min/Max | Filter by ORB size |

## Performance Metrics

- **Net Points/Dollars**: Total P&L
- **Points/Day**: Average daily return
- **Win Rate**: Percentage of winning trades
- **Profit Factor**: Gross profit / Gross loss
- **Max Drawdown**: Largest peak-to-trough decline
- **Sharpe Ratio**: Risk-adjusted returns

## Optimization Engine

### Process
1. Tests all parameter combinations (500+ depending on locks)
2. Filters results to 100+ trades only
3. Ranks by points/day performance
4. Allows finding best OR worst strategies

### Stop Management Combos
- `basic`: Fixed stop/target distances
- `trail`: Trailing stop with selectable offsets
- `cost`: Move stop to breakeven after threshold
- `behind2`: Stop behind the last two candle extremes
- `book50`: Book half the position once profit target is hit
- Hybrids (`trail_cost`, `trail_book50`, `cost_book50`, `trail_cost_book50`) combine the behaviours above and are fully tested during optimization

### Speed
- JavaScript version: ~5 seconds
- Python backend: Multi-core parallel engine (10x+ faster for large sweeps)

## API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/upload_csv` | POST | Upload and parse CSV data |
| `/api/backtest` | POST | Run single backtest |
| `/api/optimize` | POST | Run full optimization |
| `/api/test_date` | POST | Test specific date ORB |
| `/api/run_tests` | GET | Run system tests |
| `/api/get_years` | GET | Get available years |
| `/api/set_year` | POST | Set year filter |

## Testing Suite

Built-in tests verify:
- ORB calculation accuracy
- Entry timing logic
- Time zone conversion
- Stop/Target calculations
- P/L computation
- Filter functionality

Additional verification:
- `test_reverse.py` issues paired backtests (normal vs. reversed) against the running API to ensure reverse trading mirrors base results. Requires the backend to be running and the optional `requests` dependency.

## Usage Workflow

1. **Load Data**: Upload CSV file with historical prices
2. **Manual Testing**: Adjust parameters and run backtest
3. **Optimization**: Find best performing strategies automatically
4. **Analysis**: Review trades, equity curve, and metrics
5. **Verification**: Test specific dates for ORB accuracy

## Important Notes

### Data Quality
- Ensure 5-minute bars are complete and accurate
- Remove duplicate bars if present
- Verify market hours alignment

### Backtesting Assumptions
- No slippage or commissions included
- Perfect fill at stop/target prices
- One contract traded ($20 per point)

### Statistical Significance
- 100+ trades minimum for reliable results
- Consider market regime changes
- Test across multiple years

## Performance Tips

- Use Chrome/Firefox for best performance
- Keep CSV files under 10MB for smooth operation
- Close other applications during optimization
- Allow 10-15 seconds for full optimization

## Troubleshooting

### Common Issues

1. **"No data loaded"**: Check CSV format matches specification
2. **"CORS error"**: Ensure Flask backend is running
3. **"0 trades"**: Verify market hours in data
4. **Slow optimization**: Normal for Python version (10-15s)
5. **Reverse trades inactive**: Reverse mode only applies when `stopType` is `fixed` (required to swap stop/target levels)

### Debug Mode
Check browser console (F12) for detailed error messages

## Risk Disclaimer
This system is for educational and research purposes only. Past performance does not guarantee future results. Trading futures involves substantial risk of loss.

## Version History

### v2.0 (Current)
- Fixed entry logic (next bar execution)
- Added Python backend option
- Date-specific ORB testing
- Comprehensive test suite
- Trade reversal feature

### v1.0
- Initial release
- Basic ORB strategy
- JavaScript-only implementation

## License
MIT License - Free to use and modify

## Support
For issues or questions, refer to code comments and inline documentation.

---

*Built with accuracy, tested with rigor, designed for traders.*
