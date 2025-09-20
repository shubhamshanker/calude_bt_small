#!/usr/bin/env python3
"""
Quick test script to verify reverse trading logic
"""

import sys
import json
import requests
from datetime import datetime, timedelta

def test_reverse_logic():
    """Test reverse trading logic by comparing normal vs reversed results"""

    # Test parameters
    test_params = {
        "orbPeriod": 15,
        "stopType": "fixed",
        "stopPoints": 30,
        "targetPoints": 40,
        "entryDelay": 0,
        "breakoutType": "close",
        "entryPriceType": "open",
        "stopLossCombo": "basic"
    }

    print("Testing reverse trading logic...")

    try:
        # Test normal trading
        print("\n1. Testing NORMAL trading...")
        normal_params = test_params.copy()
        normal_params["reverseTrades"] = False

        response = requests.post('http://127.0.0.1:5001/api/backtest',
                               json=normal_params,
                               timeout=30)

        if response.status_code != 200:
            print(f"   Error in normal test: HTTP {response.status_code}")
            return False

        normal_payload = response.json()
        if not normal_payload.get('success'):
            print(f"   Backend reported failure: {normal_payload.get('error', 'unknown error')}")
            return False

        normal_result = normal_payload.get('results', {})
        normal_points = normal_result.get('totalPoints', 0.0)
        normal_trades = len(normal_result.get('trades', []))
        print(f"   Normal: {normal_trades} trades, {normal_points:.2f} total points")

        # Test reverse trading
        print("\n2. Testing REVERSE trading...")
        reverse_params = test_params.copy()
        reverse_params["reverseTrades"] = True

        response = requests.post('http://127.0.0.1:5001/api/backtest',
                               json=reverse_params,
                               timeout=30)

        if response.status_code != 200:
            print(f"   Error in reverse test: HTTP {response.status_code}")
            return False

        reverse_payload = response.json()
        if not reverse_payload.get('success'):
            print(f"   Backend reported failure: {reverse_payload.get('error', 'unknown error')}")
            return False

        reverse_result = reverse_payload.get('results', {})
        reverse_points = reverse_result.get('totalPoints', 0.0)
        reverse_trades = len(reverse_result.get('trades', []))
        print(f"   Reverse: {reverse_trades} trades, {reverse_points:.2f} total points")

        # Verify the logic
        print("\n3. Verification:")
        print(f"   Normal total points:  {normal_points:.2f}")
        print(f"   Reverse total points: {reverse_points:.2f}")
        print(f"   Expected reverse:     {-normal_points:.2f}")

        # Check if reverse points are exactly negative of normal points
        if abs(reverse_points - (-normal_points)) < 0.01:  # Allow for small floating point differences
            print("   ✅ PASS: Reverse points are exactly negative of normal points!")
            return True
        else:
            difference = abs(reverse_points - (-normal_points))
            print(f"   ❌ FAIL: Difference of {difference:.6f} points detected")
            return False

    except Exception as e:
        print(f"   Error during test: {str(e)}")
        return False

if __name__ == "__main__":
    success = test_reverse_logic()
    sys.exit(0 if success else 1)
