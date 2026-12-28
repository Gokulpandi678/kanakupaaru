# Broker APIs for investment tracking

Reference for reading portfolio data from Dhan and Angel One. Only read calls are listed. No order placement.

Sources, read on 28 December 2026:
- Dhan: the exported DhanHQ documentation (`dhan-api-docs.md`)
- Angel One: <https://smartapi.angelone.in/docs>

Sample values are shortened from those documents. Nothing here has been run against a live account. Zerodha is not covered yet.

## 1. What each broker gives

| Data | Dhan (free) | Angel One (free) |
|---|---|---|
| Holdings | Yes, with average cost and last price | Yes, with profit and totals |
| Open positions | Yes | Yes |
| Today's trades | Yes | Yes |
| **Past trades** | **Yes, with charges and taxes** | **Not found in the docs: import CSV** |
| Ledger (money in and out) | Yes | Not found in the docs |
| Funds | Yes | Yes |
| Daily price history | Not in the free plan | Yes, `getCandleData` |
| Instrument list | Public CSV | Public JSON |

## 2. Calls to use

| Purpose | Dhan | Angel One |
|---|---|---|
| Log in | Consent flow | Publisher login redirect |
| Check the session | `GET /v2/profile` | `getProfile` |
| Holdings | `GET /v2/holdings` | `getAllHolding` |
| Positions | `GET /v2/positions` | `getPosition` |
| Trades | `GET /v2/trades/{from}/{to}/{page}` | `getTradeBook` (today only) |
| Funds | `GET /v2/fundlimit` | `getRMS` |
| Ledger | `GET /v2/ledger` | none found |
| End-of-day prices | none (paid) | `getCandleData` |

---

## 3. Dhan

Base URL `https://api.dhan.co`. Every data call sends the header `access-token: <token>`.

### 3.1 Login (consent flow)

Keeps the PIN and TOTP out of the app.

**Step 1.** `POST https://auth.dhan.co/app/generate-consent?client_id={clientId}`
Headers: `app_id: <api key>`, `app_secret: <api secret>`

```json
{ "consentAppId": "8f14e45f-...", "consentAppStatus": "GENERATED", "status": "success" }
```

**Step 2.** Open in the browser: `https://auth.dhan.co/login/consentApp-login?consentAppId={consentAppId}`
After login Dhan redirects to `{your redirect URL}/?tokenId=...`

**Step 3.** `POST https://auth.dhan.co/app/consumeApp-consent?tokenId={tokenId}` with the same two headers.

```json
{ "dhanClientId": "1000000001", "dhanClientName": "JOHN DOE", "accessToken": "eyJ...", "expiryTime": "2025-01-01T09:00:00.000" }
```

- A token lasts 24 hours. The API key and secret last 12 months.
- Up to 25 `consentAppId` values a day.
- Shortcut for testing: generate a token on web.dhan.co under Profile → Trading & Data APIs. `GET /v2/RenewToken` (headers `access-token`, `dhanClientId`) extends such a token while it is still active.
- `POST https://auth.dhan.co/app/generateAccessToken?dhanClientId=&pin=&totp=` also exists. Avoid it: it needs the PIN and TOTP.

### 3.2 Holdings: `GET /v2/holdings`

```json
[{ "exchange": "ALL", "tradingSymbol": "IDEA", "securityId": "14366", "isin": "INE669E01016",
   "totalQty": 1, "dpQty": 1, "t1Qty": 0, "mtf_t1_qty": 0, "mtf_qty": 0,
   "availableQty": 1, "collateralQty": 0, "avgCostPrice": 12.97, "lastTradedPrice": 12.97 }]
```

`totalQty` is T1 plus delivered. `availableQty` excludes pledged shares.

### 3.3 Positions: `GET /v2/positions`

```json
[{ "tradingSymbol": "IDEA", "securityId": "14366", "positionType": "LONG", "exchangeSegment": "NSE_EQ",
   "productType": "INTRADAY", "buyAvg": 12.97, "buyQty": 1, "sellAvg": 0.0, "sellQty": 0, "netQty": 1,
   "realizedProfit": 0.0, "unrealizedProfit": 0.03, "multiplier": 1,
   "drvExpiryDate": "NA", "drvOptionType": "NA", "drvStrikePrice": 0.0 }]
```

`positionType`: `LONG`, `SHORT`, `CLOSED`. `productType`: `CNC`, `INTRADAY`, `MARGIN`, `MTF`.

### 3.4 Trade history: `GET /v2/trades/{from-date}/{to-date}/{page}`

Dates are `YYYY-MM-DD`. Pages start at `0`.

```json
[{ "orderId": "112111182198", "exchangeTradeId": "50012345", "transactionType": "BUY",
   "exchangeSegment": "NSE_EQ", "productType": "INTRADAY", "customSymbol": "Vodafone Idea",
   "securityId": "14366", "isin": "INE669E01016", "instrument": "EQUITY",
   "tradedQuantity": 1, "tradedPrice": 12.97, "exchangeTime": "2026-11-13 09:15:03",
   "brokerageCharges": 0.0, "stt": 0.01, "sebiTax": 0.0, "serviceTax": 0.0,
   "exchangeTransactionCharges": 0.0, "stampDuty": 0.0,
   "drvExpiryDate": "NA", "drvOptionType": "NA", "drvStrikePrice": 0.0 }]
```

The export gives no page size or longest date range. Test both.

`GET /v2/trades` returns only the day's trades.

### 3.5 Funds: `GET /v2/fundlimit`

```json
{ "availabelBalance": 25000.0, "sodLimit": 25000.0, "collateralAmount": 0.0, "receiveableAmount": 0.0,
  "utilizedAmount": 12.97, "blockedPayoutAmount": 0.0, "withdrawableBalance": 24987.03 }
```

The spellings `availabelBalance` and `receiveableAmount` are Dhan's own.

### 3.6 Ledger: `GET /v2/ledger?from-date=&to-date=`

```json
[{ "narration": "FUNDS DEPOSITED", "voucherdate": "Nov 03, 2026", "voucherdesc": "PAYIN",
   "vouchernumber": "202611030001", "debit": "0.00", "credit": "25000.00", "runbal": "25000.00" }]
```

Amounts are strings. This gives the dated money in and out that XIRR on the whole account needs.

### 3.7 Instrument list

`https://images.dhan.co/api-data/api-scrip-master.csv` (or `api-scrip-master-detailed.csv`)

### 3.8 Errors and limits

| Code | Meaning | What the app should do |
|---|---|---|
| `DH-901` | Token invalid or expired | Ask to reconnect |
| `DH-902` | No access or not subscribed | Show which plan is needed |
| `DH-904` | Too many requests | Wait and retry |
| `DH-905` | Bad or missing field | Log it |
| `DH-907` | No data or bad parameters | Treat as empty, and log it |
| `DH-908`, `DH-909` | Server or network fault | Retry later |

Non-trading calls: 20 a second. A static IP is needed for placing, changing and cancelling orders, which this app will not do.

---

## 4. Angel One

Base URL `https://apiconnect.angelone.in`

Headers on every call:

```
Authorization: Bearer <jwt token>
Content-Type: application/json
Accept: application/json
X-UserType: USER
X-SourceID: WEB
X-ClientLocalIP: <local IP>
X-ClientPublicIP: <public IP>
X-MACAddress: <MAC address>
X-PrivateKey: <API key>
```

Every response has the same wrapper:

```json
{ "status": true, "message": "SUCCESS", "errorcode": "", "data": {} }
```

### 4.1 Login

**Redirect (preferred).** Open:

```
https://smartapi.angelone.in/publisher-login?api_key=xxx&redirect_url=yyy&state=zzz
```

Angel redirects to your URL with `auth_token` and `feed_token` in the query. Check that `state` matches what you sent.

**Direct (avoid).** `POST /rest/auth/angelbroking/user/v1/loginByPassword` with `clientcode`, `password` (PIN) and `totp`. It returns `jwtToken`, `refreshToken`, `feedToken`.

**Refresh.** `POST /rest/auth/angelbroking/jwt/v1/generateTokens` with `{ "refreshToken": "..." }`. The redirect text mentions no refresh token, so expect to log in again.

**Logout.** `POST /rest/secure/angelbroking/user/v1/logout` with `{ "clientcode": "..." }`

Sessions last until 12 midnight.

### 4.2 All holdings: `GET /rest/secure/angelbroking/portfolio/v1/getAllHolding`

```json
{ "holdings": [{ "tradingsymbol": "TATASTEEL-EQ", "exchange": "NSE", "isin": "INE081A01020",
    "t1quantity": 0, "realisedquantity": 2, "quantity": 2, "authorisedquantity": 0, "product": "DELIVERY",
    "collateralquantity": null, "collateraltype": null, "haircut": 0,
    "averageprice": 111.87, "ltp": 130.15, "symboltoken": "3499", "close": 129.6,
    "profitandloss": 37, "pnlpercentage": 16.34 }],
  "totalholding": { "totalholdingvalue": 5294, "totalinvvalue": 5116,
    "totalprofitandloss": 178.14, "totalpnlpercentage": 3.48 } }
```

### 4.3 Positions: `GET /rest/secure/angelbroking/order/v1/getPosition`

Numbers come as strings. Main fields:

```json
[{ "buyamount": "2235.80", "sellamount": "0", "buyavgprice": "2235.80", "sellavgprice": "0",
   "netqty": "1", "netprice": "2235.80", "netvalue": "- 2235.80", "lotsize": "1",
   "optiontype": "", "expirydate": "", "strikeprice": "-1", "cfbuyqty": "0", "cfsellqty": "0" }]
```

Also expect the symbol, exchange and product fields; check a live response.

### 4.4 Trade book (today): `GET /rest/secure/angelbroking/order/v1/getTradeBook`

```json
[{ "exchange": "NSE", "producttype": "DELIVERY", "tradingsymbol": "ITC-EQ", "instrumenttype": "",
   "transactiontype": "BUY", "fillprice": "175.00", "fillsize": "1", "tradevalue": "175.00",
   "orderid": "201020000000095", "fillid": "50005750", "filltime": "13:27:53",
   "expirydate": "", "optiontype": "", "strikeprice": "-1" }]
```

No date and no charges. Store the fetch date, and de-duplicate on date plus `orderid` plus `fillid`.

### 4.5 Funds: `GET /rest/secure/angelbroking/user/v1/getRMS`

```json
{ "net": "...", "availablecash": "...", "availableintradaypayin": "0", "availablelimitmargin": "0",
  "collateral": "0", "m2munrealized": "0", "m2mrealized": "0", "utiliseddebits": "0" }
```

### 4.6 Daily prices: `POST /rest/secure/angelbroking/historical/v1/getCandleData`

```json
{ "exchange": "NSE", "symboltoken": "3045", "interval": "ONE_DAY",
  "fromdate": "2026-01-01 09:15", "todate": "2026-12-28 15:30" }
```

Response `data` is a list of `[timestamp, open, high, low, close, volume]`:

```json
[["2023-09-06T11:15:00+05:30", 19571.2, 19573.35, 19534.4, 19552.05, 0]]
```

- One `ONE_DAY` request covers up to 2000 days.
- Index tokens work too: the docs' example uses `99926000`. Confirm the Nifty 50 token in the instrument list before using it as the benchmark.

### 4.7 Instrument list

`https://margincalculator.angelone.in/OpenAPI_File/files/OpenAPIScripMaster.json`

```json
[{ "token": "2885", "symbol": "RELIANCE-EQ", "name": "RELIANCE", "expiry": "", "strike": "-1.000000",
   "lotsize": "1", "instrumenttype": "", "exch_seg": "nse_cm", "tick_size": "5.000000" }]
```

### 4.8 Errors and limits

| Code | Meaning | What the app should do |
|---|---|---|
| `AG8001`, `AG8002`, `AG8003` | Token invalid, expired or missing | Ask to reconnect |
| `AB8050`, `AB8051` | Refresh token invalid or expired | Ask to reconnect |
| `AB1010`, `AB1011` | Session expired or not logged in | Ask to reconnect |
| `AB1004` | Something went wrong | Retry later |

| Call | Per second | Per minute | Per hour |
|---|---|---|---|
| Holdings, positions, trade book | 1 | not set | not set |
| `getRMS` | 2 | not set | not set |
| `getProfile` | 3 | not set | 1000 |
| `getCandleData` | 2 | 40 | 2000 |

---

## 5. One shape for both brokers

| App field | Dhan | Angel One |
|---|---|---|
| isin | `isin` | `isin` (holdings only) |
| symbol | `tradingSymbol` | `tradingsymbol` |
| broker instrument id | `securityId` | `symboltoken` |
| quantity | `totalQty` | `quantity` (check how `t1quantity` adds in) |
| average cost | `avgCostPrice` | `averageprice` |
| last price | `lastTradedPrice` | `ltp` |
| side | `transactionType` | `transactiontype` |
| trade price, quantity | `tradedPrice`, `tradedQuantity` | `fillprice`, `fillsize` |
| trade id | `exchangeTradeId` | `fillid` |

- Join the same share across brokers on **ISIN**. Angel trades have no ISIN, so map them through holdings or the symbol.
- Store money in paise, as the app already does. Convert on the way in.

## 6. Rules to follow when building

- API secrets and access tokens stay on the server. Never in the browser or in git.
- Do not store PINs or TOTP secrets. Use the redirect logins.
- Store every trade on first fetch, so history builds up even where the broker only returns today's.

## 7. To confirm with real accounts

1. Dhan trade history: page size, how far back it goes, longest date range.
2. Angel One: full position fields, and whether holdings `quantity` includes T1.
3. Redirect login for both, with a `localhost` redirect URL.
