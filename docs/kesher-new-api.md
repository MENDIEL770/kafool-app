# קשר (Kesher) — ה-API החדש ומה הוא אומר עבור כפול

> מקור: "תיעוד api חדש קשר.pdf" (108 עמודים, "דצמבר 2026"), נקרא במלואו.
> כל שם שדה / נתיב מצוטט כפי שמופיע ב-PDF. כל מה שה-PDF לא אומר מסומן **❓ לא ידוע**.
> מספרי שורות בקוד נכונים ל-commit `9ea499c` (main) + שינויים לא-מחויבים בעץ העבודה.

---

## 0. תקציר — מה משתנה ומתי

| נושא | היום (API ישן) | ב-API החדש |
|---|---|---|
| כתובת | `https://kesherhk.info/ConnectToKesher/ConnectToKesher` + `func` בגוף | `https://new.kesherhk.info/api/v1` + נתיב REST לכל פעולה |
| הזדהות | `userName` + `password` בגוף הבקשה | `Authorization: Bearer <API key>` (`sk_live_…` / `sk_test_…`) |
| סכומים | חלק מהפונקציות בשקלים (`"150.00"`) | **תמיד באגורות, מספר שלם** (`amountMinor`: ₪150 = `15000`) |
| מזהה עסקה / הו"ק | `NumTransaction`, `transactionNumber`, `ObligationReference` | `asmachta` (= `uniqueRef`) + `id` (UUID) |
| דף תשלום | `ultra.kesherhk.info/external/paymentPage/<id>` / `kesherhk.info/PaymentPage?...` | `https://…/pay/{publicId}?t=…` (קישור אישי נוצר ב-API) |
| נתוני מעקב שלנו | `addactiondata` → חוזר כ-`addData` / `adddata` | `clientReferenceId` (עד 100 תווים) + `metadata` (עד 20 זוגות) |
| Webhook | GET/POST לא חתום, פורמטים משתנים (`isSucces`, `Customer/Obligation`, `KesherStatus`) | POST JSON חתום HMAC-SHA256, אירועים טיפוסיים (`transaction.succeeded` וכו'), retries |
| שגיאות | `GetErrorValue` | `error.code` קבוע באנגלית + `error.message` בעברית + HTTP status |

**מתי:** ה-PDF **לא מציין תאריך** להפסקת ה-API הישן או לכיבוי הדפים הישנים. הרמזים היחידים: כותרת המסמך "דצמבר 2026", והשדה `isForeignCard` שמוחזר `null` ל"עסקאות מלפני סוף דצמבר 2026" (עמ' 64) — כלומר המערכת החדשה מתחילה לרשום נתונים מסוף דצמבר 2026. לפי מה שנמסר לבעלים: מעבר בתוך 1–2 שבועות. **❓ תאריך כיבוי הישן — לשאול את קשר.**

**השורה התחתונה עבורנו:** כל אינטגרציית קשר של כפול היום בנויה על (1) כתובות דפי תשלום סטטיות עם פרמטרי query (`total`, `addactiondata`, `successurl`…), (2) webhook לא חתום בשני פורמטים ישנים, (3) דף תודה שרושם תרומה מתוך פרמטרי ה-URL. ה-PDF החדש לא מתעד אף אחד משלושת המנגנונים האלה — הוא מתעד קישורים אישיים שנוצרים בשרת עם מפתח API, webhook חתום, ו-`returnUrls` ש"לא מצורף אליה שום פרמטר". אם קשר לא ישמרו תאימות לאחור, **תרומות ייכשלו ברישום**.

---

## 1. ה-API החדש — כללי

### 1.1 כתובת וסביבות
- Base URL: `https://new.kesherhk.info/api/v1` (עמ' 1).
- **אין כתובת sandbox נפרדת.** מפתח בדיקה `sk_test_…` "קורא וכותב על נתוני ניסיון בלבד, באותה כתובת. שום כסף לא זז, ורק כרטיסי ניסיון מתקבלים" (עמ' 4). כשסביבת הניסיון לא זמינה → `503 service_unavailable`.
- ❓ מספרי כרטיסי ניסיון — לא מפורטים ב-PDF (הדוגמה משתמשת ב-`4580000000000000`).
- תוסף WooCommerce: "מצב בדיקה" בתוסף עדיין לא זמין (עמ' 18).

### 1.2 אימות והרשאות (עמ' 4–5)
- יצירת מפתח: באתר קשר כמנהל חברה → הגדרות ← מפתחים ← מפתח חדש. **המפתח מוצג פעם אחת בלבד**; קשר שומרים רק hash. אבד → מבטלים ויוצרים חדש.
- **החברה נגזרת מהמפתח** — אין פרמטר חברה; מפתח של חברה אחת לא רואה חברה אחרת. ⇒ לכל ארגון בכפול נדרש מפתח משלו.
- כותרת: `Authorization: Bearer $KESHER_API_KEY`. בלי מפתח תקין → `401` `{"error":{"code":"unauthorized","message":"מפתח ה-API חסר או אינו תקין"}}`.
- מגבלת קצב: 120 קריאות/דקה למפתח (ברירת מחדל, מנהל יכול לשנות) → `429`.

**17 הרשאות (scopes):**

| scope | סוג | מה מאפשר |
|---|---|---|
| `customers:read` | קריאה | קריאת לקוחות |
| `customers:write` | כתיבה | יצירה ועדכון לקוחות |
| `payment-methods:read` | קריאה | אמצעי תשלום |
| `transactions:read` | קריאה | עסקאות |
| `obligations:read` | קריאה | הוראות קבע |
| `tokens:write` | כתיבה | יצירת טוקן כרטיס |
| `payments:write` | כתיבה · מזיז כסף | חיוב, זיכוי וביטול |
| `refunds:write` | כתיבה · מזיז כסף | זיכוי וביטול עסקאות |
| `obligations:write` | כתיבה · מזיז כסף | יצירה ושינוי הו"ק |
| `pages:read` | קריאה | לינקים לתשלום וקטגוריות |
| `pages:write` | כתיבה | יצירת לינקים לתשלום |
| `receipts:read` | קריאה | קבלות |
| `receipts:write` | כתיבה | ביטול קבלה בלי זיכוי |
| `events:read` | קריאה | משיכת Webhooks שלא התקבלו |
| `integrations:write` | כתיבה | חיבור EZCount |
| `messages:write` | כתיבה · שיחה בתשלום | צינתוק / קוד קולי |
| `companies:write` | כתיבה · מנהל קשר בלבד | הקמת חברה |

### 1.3 אישור פעולות כסף (עמ' 9–10)
- פעולה שמזיזה כסף ("יכול לחכות לאישור מנהל") יכולה להחזיר `202`:
  `{"status":"pending_approval","pendingActionId":"<uuid>","summary":"…","expiresAt":"…"}`.
- מנהל מאשר באתר: מפתחים › ממתין לאישור. מצב נקרא ב-`GET /pending-actions/{id}` (❓ מבנה התשובה לא מתועד).
- **במפתח API: כבוי כברירת מחדל**; באפליקציית OAuth: דלוק כברירת מחדל.
- מפתח שדורש אישור **לא יכול לחייב לפי `cardReference`** (422).
- ⇒ למפתח של כפול: לוודא שהאפשרות כבויה, אחרת זיכויים יחזרו 202 ולא יבוצעו מיד.

### 1.4 מזהים, סכומים, תאריכים (עמ' 7)
- כל מזהה שיוצא מה-API הוא UUID; המספרים הפנימיים של הסליקה לא נחשפים.
- `apiIdentity` — מזהה הלקוח **במערכת שלכם**.
- `asmachta` — מספר העסקה / הו"ק; משמש בנתיבים (`/transactions/{asmachta}/refund`, `/obligations/{asmachta}`). כשכמה רשומות חולקות אסמכתא (למשל כל חיובי הו"ק) → `409 ambiguous_reference` ו-`error.details` מפרט; שולחים שוב עם ה-`id` (UUID).
- `pageNumber` — מספר הלינק לתשלום; **קובע מסוף וקטגוריה**. מקבלים מ-`GET /payment-pages`.
- `amountMinor` — שלם, באגורות. תאריך `YYYY-MM-DD`, זמן ISO 8601.
- מטבע בבקשות: `1` = ₪ · `2` = $ · `16` = £ · `19` = €. בתשובות מופיע לעתים כמחרוזת (`"currency": "shekel"`), ובחלק כמספר (`card-holds`: `"currency": 1`). מיפוי בתשובה: `shekel=1 · dollar=2 · pound=16 · euro=19`.

### 1.5 דפדוף (עמ' 7–8)
`page` (מ-1), `pageSize` (עד 200). בעסקאות: `cursor` = `nextCursor` מהתשובה הקודמת (keyset). כל רשימה מחזירה:
```json
{ "data": [ ... ], "pagination": { "page": 1, "pageSize": 20, "total": null, "hasMore": true, "nextCursor": "…" } }
```
`total` יכול להיות `null` כשהספירה כבדה.

### 1.6 שגיאות (עמ' 8–9)
מבנה: `error.code` (באנגלית, לפיו מטפלים), `error.message` (בעברית, אפשר להציג), `error.request_id` (`req_…`, גם בכותרת `Request-Id` בכל תשובה), `error.doc_url`, `error.details` (בולידציה: `path`+`message`; ב-`ambiguous_reference`: השורות).
שדה שה-API לא מכיר (גם שגיאת כתיב) → **נדחה** (לא מתעלמים).

| HTTP | `code` | מתי |
|---|---|---|
| 400 | `validation_error` | שדה חסר / לא תקין / לא מוכר |
| 400 | `bad_request` | בקשה לא תקינה מסיבה אחרת |
| 401 | `unauthorized` | מפתח חסר/לא תקין/מבוטל |
| 403 | `forbidden` | אין הרשאה, או שהשירות לא פעיל לחברה |
| 404 | `not_found` | לא קיים / שייך לחברה אחרת |
| 409 | `conflict` | התנגשות (למשל ת"ז של לקוח אחר), בקשה זהה עדיין רצה, או תוצאה לא ידועה — בפעולת כסף: בודקים לפני ששולחים שוב |
| 409 | `ambiguous_reference` | כמה עסקאות/הוראות חולקות אסמכתא; שום דבר לא בוצע |
| 422 | `unprocessable_entity` | תקין אבל לא ניתן לבצע |
| 429 | `rate_limited` | מעל מגבלת הקצב |
| 500 | `internal_error` | תקלה אצלם — בפעולת כסף בודקים קודם אם נוצרה עסקה |
| 503 | `service_unavailable` | מפתח בדיקה וסביבת הניסיון לא זמינה |

**סירוב ≠ שגיאה:** כשחברת האשראי מסרבת — HTTP מצליח עם `success: false`, `code` מספרי מהסליקה ו-`errorMessage`/`message`.

קודי סליקה נפוצים (עמ' 9):

| `code` | מה קרה | מה עושים |
|---|---|---|
| 6 | CVV או ת"ז שגויים | לבקש להקליד שוב |
| 65 | חברת האשראי סירבה למטבע | מטבע/כרטיס אחר |
| 420 | סירוב למספר התשלומים | פחות תשלומים / כרטיס אחר |
| 1201 · 1202 | מספר תשלומים/מטבע לא תקין או לא מורשה במסוף; החיוב לא רץ | לתקן בקשה |
| 1009 | חיוב בהצמדה ושער בנק ישראל לא עודכן | לשלוח מאוחר יותר |
| ‎-409 (ב-PDF מופיע "409-"; ❓ ייתכן שזה 409) | הבקשה כבר בטיפול; לא בוצע חיוב כפול | לבדוק אם התשלום בוצע |
| 941 | (ב-retry) עסקה שאי אפשר לחייב שוב | — |
| 944 | מופיע כ-`code` בדוגמאות הצלחה של refund/void | ❓ משמעות מדויקת לא מוסברת |

---

## 2. Webhooks (עמ' 10–12, 20–22, 99–101)

### 2.1 הגדרה
- באתר קשר: אזור המפתחים → Webhooks. https (מומלץ) או http, **בפורט ברירת המחדל**, **עד 10 כתובות לחברה**. סוד החתימה (`whsec_…` לפי עמ' 18) **מוצג פעם אחת**.
- יש גם "כתובת לעדכונים" ברמת לינק (לשונית "הטמעה באתר חיצוני" או אזור המפתחים): "אנחנו שולחים אליה קוד, והשרת שלכם צריך להחזיר אותו. רק אז מתחילות להגיע הודעות. היא מקבלת רק אירועים של הלינקים שלה (עד 50)." **❓ פורמט ה-handshake (איפה הקוד מגיע ואיך מחזירים אותו) לא מתועד.**

### 2.2 הבקשה שמגיעה
```http
POST /your/webhook HTTP/1.1
Content-Type: application/json
Kesher-Webhook-Id: 0192f3a1-7c4e-7b21-9d0e-5a8c3e61b2f4
Kesher-Webhook-Timestamp: 1791367200
Kesher-Webhook-Signature: v1=5d1c…

{
  "id": "0192f3a1-…",
  "type": "transaction.succeeded",
  "apiVersion": "v1",
  "createdAt": "2026-10-07T10:00:00.000Z",
  "data": { "object": {
    "id": "…", "clientReferenceId": "USR-77",
    "metadata": { "group": "g3", "course": "python-101" },
    "pageNumber": 480123, "amountMinor": 45000, "currency": "shekel",
    "status": "success", "cardLast4": "4242", … } }
}
```
- `data.object` = "הרשומה כפי שהיא עכשיו, כמו בקריאת ה-GET שלה, בלי ת"ז ועם מספר חשבון מוסתר" (תיאור ב-`/events`, עמ' 100). כלומר לעסקה — השדות של `GET /transactions` (ראו 3.9), כולל `payerName`, `payerEmail`, `payerPhone`, `obligationId`, `obligationUniqueRef`, `clientReferenceId`, `metadata`. ❓ הדוגמה בעמ' 11 קטועה ("…"), אז לאמת מול payload אמיתי.
- זיכוי: "עסקת זיכוי נושאת את המזהה והמידע של העסקה המקורית". הו"ק: "כל חיוב חודשי נושא את המזהה והמידע של ההוראה" (עמ' 21).

| כותרת | מה בה |
|---|---|
| `Kesher-Webhook-Id` | מזהה האירוע — **זהה בכל ניסיון חוזר** (לזיהוי כפילויות) |
| `Kesher-Webhook-Timestamp` | זמן השליחה (שניות Unix) — לדחות הודעה ישנה מ-5 דקות |
| `Kesher-Webhook-Signature` | `v1=` ואחריו HMAC-SHA256 hex. בזמן החלפת סוד יש שתי חתימות מופרדות בפסיק — מספיק שאחת תתאים |

### 2.3 אימות חתימה
HMAC-SHA256 עם הסוד על: `<Kesher-Webhook-Id>.<Kesher-Webhook-Timestamp>.<raw body כפי שהגיע>`. הקוד הרשמי מה-PDF (עמ' 11):
```ts
import { createHmac, timingSafeEqual } from 'node:crypto';
/** rawBody = the request body EXACTLY as received - before JSON.parse.
 *  After it returns true, drop a Kesher-Webhook-Id you have already processed. */
export function verifyKesherWebhook(rawBody: Buffer | string,
  headers: Record<string, string | string[] | undefined>, secret: string): boolean {
  if (!secret) return false;
  const id = String(headers['kesher-webhook-id'] ?? '');
  const ts = String(headers['kesher-webhook-timestamp'] ?? '');
  const signatures = String(headers['kesher-webhook-signature'] ?? '');
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return false;
  if (!/^\d{1,15}$/.test(ts) || Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const expected = createHmac('sha256', secret).update(id + '.' + ts + '.').update(rawBody).digest();
  let ok = false;
  for (const entry of signatures.split(',')) {
    const m = /^v1=([0-9a-f]{64})$/i.exec(entry.trim());
    if (m && timingSafeEqual(Buffer.from(m[1]!, 'hex'), expected)) ok = true;
  }
  return ok;
}
```

### 2.4 תשובה ו-retries (עמ' 12)
| התשובה שלנו | מה קשר עושים |
|---|---|
| `2xx` **תוך 10 שניות** | נמסר |
| `5xx` · `408` · `425` · `429` · אין תשובה תוך 10 שניות | שולחים שוב: אחרי 10 שניות, בהמתנה שגדלה עד שעה, ומשם פעם בשעה. **הודעות הבאות של אותו לקוח מחכות** כדי לשמור סדר |
| `429` / `503` עם `Retry-After` | מחכים כמה שביקשנו, עד שעה |
| `4xx` אחר | מסומן ככישלון ביומן, התור ממשיך. אפשר לשלוח שוב ידנית |
| `3xx` | **לא עוקבים אחרי הפניה** |
| `410`, או 24 שעות של כישלונות רצופים | **הכתובת נחסמת**; ההודעות נשמרות עד שמשחררים |
| לא נמסר תוך 30 ימים | ההודעה פגה |

### 2.5 סוגי אירועים (עמ' 10–11, 100)
- עסקאות: `transaction.created` (ממתינה), `transaction.succeeded`, `transaction.failed`, `transaction.voided`, `transaction.refunded`, `transaction.deposited` (שודרה/הופקדה), `transaction.returned` (חזרה ממס"ב), `transaction.updated`
- הו"ק: `obligation.created`, `obligation.updated`, `obligation.paused`, `obligation.resumed`, `obligation.cancelled`, `obligation.ended`
- לקוחות: `customer.created`, `customer.updated`, `customer.merged`
- קבלות: `receipt.issued`, `receipt.cancelled`
- אמצעי תשלום: `payment_method.added`, `payment_method.updated`, `payment_method.removed`
- טפסים: `form.submitted`

### 2.6 משיכת אירועים שפוספסו — `GET /events` (עמ' 99–101)
הרשאה `events:read`. אירועים מ-30 הימים האחרונים, מהישן לחדש, **מהרגע שהוגדרה כתובת Webhook ראשונה**. רק אירועים של מידע שהמפתח מורשה לקרוא.
פרמטרים: `after` (ה-`nextCursor`), `types` (מופרד בפסיק, למשל `transaction.succeeded,obligation.cancelled`), `since` (ISO, לא מוקדם מ-30 יום), `limit` (1–100, ברירת מחדל 50).
כל פריט: `id` (קבוע — לכפילויות), `type`, `apiVersion` (`v1`), `occurredAt`, `snapshotAt`, `initiatedBy` (`person` | `system`), `reasons`, `data.object` (`null` כשהרשומה כבר לא קיימת; ב-`customer.merged` גם `mergedFrom`).
חלופה: `GET /transactions?clientReferenceId=…` מחזיר את כל העסקאות של מזהה שלנו (עמ' 20).

---

## 3. כל ה-endpoints

### 3.1 מיפוי ישן → חדש (עמ' 6–7)
| API ישן (`func`) | חדש |
|---|---|
| `GetToken` | `POST /tokens` |
| `SendTransaction` | `POST /payments` |
| `SendTransaction` (הו"ק אשראי) | `POST /payments` + `chargeDay` |
| `CreditTransaction` | `POST /transactions/{asmachta}/refund` |
| `CancelTranByNumTransaction` | `POST /transactions/{asmachta}/void` |
| `SendTryAgainTransaction` | `POST /transactions/{asmachta}/retry` |
| `SendTransaction (J5)` | `POST /card-holds` |
| `ExecutionJ5Tran` | `POST /card-holds/{holdId}/capture` |
| `FreeJ5AskTran` | `POST /card-holds/{holdId}/release` |
| `SendBitTransaction` | `POST /payments` (`method.type: "bit"`) |
| `SendCashTransaction` | `POST /payments` (`cash` / `check` / `bank_transfer`) |
| `SendFastBankTransfer` | `POST /payments` (`transfer_click`) |
| `SendBankObligation` | `POST /payments` (`bank`) |
| `UpdateObligation` | `PATCH /obligations/{asmachta}` |
| `UpdateObligation (status)` | `PATCH /obligations/{asmachta}/status` |
| `ChangeChargeOptionForObligation` | `PUT /obligations/{asmachta}/payment-method` |
| `ChargeNextCollection` | `POST /obligations/{asmachta}/charge-next-collection` |
| `HasBankAuth` | `GET /bank-mandates/check` |
| `GetBankAuthList` | `GET /bank-mandates` |
| `GetTrans` / `GetAllTransForCompany` / `GetTranData` | `GET /transactions` |
| `GetObligations` | `GET /obligations` |
| `GetCustomerDetailsByApiIdentity` | `GET /customers/{apiIdentity}/details` |
| `GetLinkToken` | `POST /payment-pages/{pageNumber}/links` |
| `CheckGetCreditCard` | `POST /tokens/check-card` |
| `SendSMSCall` | `POST /customers/{apiIdentity}/voice-code` |
| `ConnectToEZCountService` | `POST /integrations/ezcount` |
| `CreateCompany` | `POST /companies` |
| `GetErrorValue` | בוטל — כל תשובה מחזירה קוד+הודעה |
| הטמעת דף תשלום (iframe) | שדות כרטיס באתר / קישור אישי לדף תשלום |

### 3.2 `POST /tokens` — טוקן לכרטיס (עמ' 22–23) · `tokens:write`
גוף: `card` (object, חובה) → `card.number` (12–19 ספרות), `card.expiry` (`MM/YY`). תשובה `201`: `token` (`tok_…`), `last4`.
**יוצא משימוש:** כששדות הכרטיס המאובטחים של הכספת פעילים — `410` "הזנת מספר כרטיס בממשק זה הופסקה". קודים: 201/400/401/403/410/422/429.

### 3.3 `POST /payments` — תשלום בכל אמצעי (עמ' 23–26) · `payments:write` (+`obligations:write` להו"ק) · יכול לחכות לאישור
**גוף:**

| שדה | סוג | חובה | תיאור |
|---|---|---|---|
| `pageNumber` | integer | ✔ | הלינק שדרכו עובר החיוב (קובע קטגוריה ומסוף) |
| `customer` | object | — | בלי → אנונימי (על שם `receiptName` או "לקוח מזדמן"). **חובה בהו"ק** |
| `customer.apiIdentity` | string | — | לקוח קיים — מספיק לבד. חדש בלי השדה → מוקצה מזהה ומוחזר ב-`customerApiIdentity` |
| `customer.fullName` / `firstName` / `lastName` | string | — | בלי `fullName` נבנה "פרטי משפחה" |
| `customer.email` / `phone` / `israeliId` | string | — | |
| `customer.street` / `houseNumber` / `apartment` / `city` / `country` | string | — | |
| `customer.comment` | string | — | עד 1000 תווים |
| `customer.customFields` | object | — | מפתח שדה → ערך; מפתח לא מוגדר נזרק |
| `amountMinor` | integer | ✔ | אגורות, >0 |
| `currency` | integer | — | 1/2/16/19; בלי → לפי הגדרות הלינק |
| `details` | string | — | תיאור על העסקה, עד 200 |
| `receiptName` | string | — | שם על הקבלה, עד 100 |
| `receiptIdentity` | string | — | ת"ז/ח"פ על הקבלה, עד 20 |
| `clientReferenceId` | string | — | **המזהה הראשי שלנו** — נשמר על העסקה, חוזר ב-Webhooks, חיפוש ב-`GET /transactions?clientReferenceId=`. עד 100 תווים: אותיות לועזיות, ספרות ו-`- _ . / # :` — לא מספר כרטיס |
| `metadata` | object | — | עד 20 זוגות; מפתח: לועזית/ספרות/`-`/`_` עד 40; ערך: עד 200 (גם עברית). חוזר ב-Webhooks, לא ניתן לחפש |
| `method` | object | ✔ | |
| `method.type` | enum | ✔ | `card` · `bit` · `cash` · `check` · `bank_transfer` · `bank` (הו"ק מס"ב) · `transfer_click` |

**`method` לפי סוג:**
- `card`: בדיוק אחד מ-`cardToken` (מ-`POST /tokens`) / `cardReference` (`csr_…`, חד-פעמית 15 דק', מ-`card.submit()`) / `chargeOptionId` (uuid של אמצעי שמור, לא עם `chargeDay`, דורש `customer`). `numPayments` (חד-פעמי: 1–36 תשלומים; הו"ק: מספר חיובים, בלי = ללא הגבלה), `chargeDay` (1–28 → הופך להו"ק), `cardExpiry` (`MM/YY`, חובה בהו"ק עם `cardToken`), `startDate` (הו"ק בלבד, היום או עתידי).
- `bit`: `phone` (חובה). דורש חשבון ביט פעיל לחברה. "המשלם מקבל קישור ב-SMS, ובתשובה `redirectUrl` - מעבירים אליו את המשלם".
- `cash`: `paymentDate` (רשות). `check`: `checkNumber`, `bank{bankId,branch,accountNumber}`, `paymentDate`. `bank_transfer`: `bank{…}`, `paymentDate`.
- `transfer_click`: `bank{bankId,branch,accountNumber}`, `payerId` (ת"ז תקינה), `transferReason` (עד 200) — כולם חובה.
- `bank` (הו"ק בנקאית): `chargeDay` (1–28, חובה), `numPayments`, `startDate`, `bank{bankId,branch,accountNumber,ownerName,ownerId}` (בלי `bank` → חשבון שמור של הלקוח). נוצרת כ-`waitingBankAuth` עד הרשאת בנק.

**תשובה (11 שדות):** `success` (bool; false = סירוב, לא שגיאת HTTP), `type`, `status` (`completed` · `pendingApproval` (ביט) · `waitingBankAuth` · `active` · `failed`), `code` (מהסליקה), `asmachta` (של העסקה, או של ההוראה בהו"ק), `customerApiIdentity`, `authorizationCode` (card), `last4` (card; **`null` כשחויב עם `cardToken`**), `redirectUrl` (bit: הקישור להשלמה · transfer_click: קישור חתימה בבנק), `pendingId` (bit / transfer_click), `errorMessage`.
קודים: 201, 202, 400, 401, 403 (חסרה הרשאה לאמצעי), 404 (דף/לקוח), 409 (ת"ז של לקוח אחר / `apiIdentity` משויך לכמה / בקשה זהה רצה או תוצאה לא ידועה), 422 (לינק לא מחובר לסליקה / לקוח חדש בלי שם / בנק או סניף לא קיימים / אין חשבון שמור), 429.

### 3.4 `POST /transactions/{asmachta}/refund` — זיכוי (עמ' 27–28) · `refunds:write` · יכול לחכות לאישור
- נתיב: `asmachta` — או `id` (UUID) מ-`GET /transactions` כשכמה עסקאות חולקות אסמכתא.
- גוף: `amountMinor` (רשות; בלי = זיכוי מלא של היתרה; חלקי עד היתרה).
- תמיד לאמצעי המקורי. אפשרי לאשראי ששודר לשב"א ולביט אצל ספק שתומך. לא שודר / מזומן / צ'ק / העברה → `void`.
- תשובה `200`: `success`, `code` (דוגמה: `944`), `message` (null בהצלחה). קודים: 200/202/400/401/403/404/**409 ambiguous**/422 (לא ניתן לזיכוי / סכום גבוה מהיתרה)/429.

### 3.5 `POST /transactions/{asmachta}/void` — ביטול לפני שידור (עמ' 28–29) · `refunds:write`
גוף: `cancelStandingOrder` (bool, רשות — מבטל גם את ההו"ק). אשראי ששודר וביט → `refund`. חיוב מס"ב לא ניתן לביטול. תשובה: `success`, `code`, `message`.

### 3.6 `POST /transactions/{asmachta}/retry` (עמ' 29–31) · `payments:write`
גוף: `chargeOptionId`, `cvv` (3–4), `identity`, `phoneAuthNumber` (עד 7, אחרי סירוב 003). תשובה: `success`, `code` (941 = לא ניתן לחייב שוב), `transactionId` (מספר מהמערכת הקודמת; null בחדשות), `authorizationCode`, `last4`, `errorMessage`.

### 3.7 J5 — תפיסת מסגרת (עמ' 31–38)
- `POST /card-holds`: `pageNumber`, `customer{…}`, `amountMinor`, `currency`, `numPayments` (1–36), אחד מ-`cardToken`/`cardReference`/`chargeOptionId`, `details`. תשובה: `success`, `code`, `holdId`, `last4`, `customerApiIdentity`, `errorMessage`. מסוף חייב EMV.
- `POST /card-holds/{holdId}/capture` (`amountMinor` רשות) → `success`, `code`, `asmachta`, `errorMessage`.
- `POST /card-holds/{holdId}/release` → אותו מבנה (`asmachta` null).
- `GET /card-holds/{holdId}` (`transactions:read`) → `id`, `status` (`open` · `captured` · `released` · `failed` · `capturing`/`releasing` · `unknown`), `amountMinor`, `currency`, `numPayments`, `customerId`, `payerName`, `payerEmail`, `cardLast4`, `cardBrand`, `authNumber`, `createdAt`, `updatedAt`.

### 3.8 הוראות קבע (עמ' 42–59)
- הקמה: `POST /payments` עם `method.type: "bank"` או `card`+`chargeDay` (ראו 3.3).
- `GET /obligations/{asmachta}` (`obligations:read`) — 43 שדות: `id`, `uniqueRef` (=האסמכתא), `status`, `isActive`, `amountMinor`, `currency`, `chargeDay`, `numPayments` (**9999 = ללא הגבלה**), `numPaymentsPassed`, `startDate`, `endDate`, `pausedUntil`, `reference`, `payerName`, `payerIdentity` (לא נשלח ב-Webhooks), `receiptName`, `purpose`, `categoryName`, `pageNumber`, `chargeType` (`credit | bank | cash | check | bit | wallet | transferByClick`), `terminalNumber`, `cardLast4`, `cardExpiry`, `cardBrand`, `bankCode`, `bankName`, `branch`, `accountNumber` (ב-Webhooks: 3–4 ספרות אחרונות), `cancelledAt`, `cancelReason`, `details`, `originalAuthNumber`, `insertDate`, `createdBy`, `sourceSystem`, `customerId`, `customerApiIdentity`, `customerRef`, `clientReferenceId`, `metadata`, `chargeOptionId`, `charge`, `hasBankAuth`.
- **סטטוסי הו"ק:** `active` · `paused` · `cancelled` · `noBankAuth` · `waitingBankAuth` · `cancelledBankAuth` · `cancelledChargeOption` · `finished` · `notSuccessInitEmvHok` · `waitingPaymentMethod`.
- `PATCH /obligations/{asmachta}` (`obligations:write`): `amountMinor`, `chargeDay`, `numPayments`, `startDate` (רק לפני חיוב ראשון), `purpose`, `reference`, `details`, `receiptName`. תשובה: `success`, `initFailure{code,reason}`.
- `PATCH /obligations/{asmachta}/status`: `status` (`paused` | `active` | `cancelled`), `pausedUntil`, `reason` (עד 200). תשובה: `status`, `pausedUntil`. `active` מפעיל מחדש גם הוראה שבוטלה ידנית; חיובים שמועדם עבר בזמן הביטול לא נגבים.
- `PUT /obligations/{asmachta}/payment-method`: אחד מ-`chargeOptionId` / `cardToken`+`cardExpiry` / `cardReference` / `bank{bankId,branch,accountNumber,ownerId,ownerName,limitSum,limitDate}`. חל על **כל ההוראות הפעילות של הלקוח** על האמצעי הישן. תשובה: `success`, `chargeOptionId`, `methodType`, `awaitingBankAuth`, `movedOrderCount`, `movedOrders`, `skippedOrders`, `oldMethodCancelled`, `defaultSet`, `initFailure`, `initFailures`.
- `POST /obligations/{asmachta}/charge-next-collection` (`amountMinor` רשות) / `DELETE` לאותה כתובת. REST בלבד.
- `GET /bank-mandates/check?bankId=&branch=&accountNumber=` → `found`, `authorized`, `status` (1 פתוח · 2 נדחה · 3 בוטל…), `statusText`, `holderName`, `amountLimitMinor`, `validUntil`, `reason`. דורש מנוי "INFO_APPROVALS".
- `GET /bank-mandates` (`status`, `from`, `to`, `page`, `pageSize`) → 21 שדות, כולל `amountShekels` (**בשקלים, לא אגורות**).

### 3.9 `GET /transactions` — דוח עסקאות (עמ' 63–66) · `transactions:read`
פרמטרים: `page`, `pageSize` (≤200), `status` (קוד סטטוס סליקה), `outcome` (`passed | failed`), `from`, `to`, `obligationId`, `pageNumber`, `group`, `q` (חיפוש חלקי, למשל לפי אסמכתא — ואז לבחור שורה ש-`uniqueRef` שווה בדיוק), `sortBy`, `sortDir`, `cursor`, `apiIdentity`, `clientReferenceId` (התאמה מדויקת).
38 שדות: `id`, `uniqueRef`, `transactionDate`, `amountMinor`, `currency`, `status` (דוגמה: `"success"`), `cardLast4`, `cardExpiry`, `cardBrand`, `isForeignCard`, `cardholderId`, `terminalNumber`, `payerName`, `payerIdentity` (לא ב-Webhooks), `payerEmail`, `payerPhone`, `authNumber`, `transactionType` (דוגמה `debit`), `creditType` (דוגמה `regular`), `creditStatus`, `returnReason`, `chargeOptionType`, `bankCode`, `bankName`, `branch`, `accountNumber`, `categoryName`, `pageNumber`, `numPayments`, `firstPaymentMinor`, `fixedPaymentMinor`, `customerId`, `customerApiIdentity`, `customerRef`, `clientReferenceId`, `metadata`, `obligationId`, `obligationUniqueRef`. (זיכוי מצביע על העסקה שלו ב-`originTransactionId` — מוזכר בתיאור, ❓ לא ברשימת השדות.)
❓ הרשימה המלאה של ערכי `status` של עסקה לא מתועדת (רק `"success"` בדוגמאות).

### 3.10 קבלות (עמ' 59–63)
- `GET /receipts` (`receipts:read`; `page`, `pageSize`, `from`, `to`, `q`) → `id`, `transactionId` (UUID של העסקה), `docNumber`, `docType` (400 קבלה · 405 קבלה על תרומה · 410 קבלה על החזר תרומה · 320 חשבונית מס/קבלה · 305 · 330 · 300 · 100 · 200 · 210 · 500 · 9999), `isCancel`, `createdAt`, `amountMinor`, `currency`, `receiptName`, `receiptFor`, `taxStatus` (`pending · allocated · failed`), `allocationNumber`, `rail` (`bank` | `credit`), **`pdfLink`**, `pdfLinkCopy`. קבלה מופקת ברקע תוך שניות אחרי חיוב מוצלח.
- `POST /transactions/{asmachta}/cancel-receipt` (`receipts:write`, מנוי RECEIPTS): `reason` (2–200, חובה) → `success`, `code`, `message`, `cancelledDocNumber`, `creditNoteDocNumber`. 502 = לא התקבל אישור.

### 3.11 לקוחות (עמ' 71–86)
- `GET /customers` (`page`, `pageSize`, `q`, `apiIdentity`, `sortBy`, `sortDir`, `favorite`, `status`, `group`, `state`, `filters`) · `POST /customers` (`fullName` חובה, + `firstName`, `lastName`, `email`, `phone`, `phone2`, `fax`, `israeliId`, `address`, `street`, `houseNumber`, `apartment`, `city`, `country`, `group`, `customerRef`, `comment`, `apiIdentity`, `favorite`, `status` (1 פעיל·2 הוקפא·3 ממתין·4 מבוטל), `openedBy` (100=API, 3=אתר…), `customFields`) · `GET /customers/{apiIdentity}` · `GET /customers/{apiIdentity}/details` (לקוח + עמוד ראשון של הו"ק/עסקאות/אמצעי תשלום) · `GET /payment-methods?apiIdentity=` (`id`, `type` credit|bank, `isActive`, `isDefault`, `last4`, `expiry`, `brand`, `bankCode`, `branch`, `accountNumber`, `accountOwnerName`, `hasBankAuth`, `activeObligationsCount`, `amountLimitMinor`, `validUntil`).

### 3.12 לינקים לתשלום (עמ' 86–99) — **הרלוונטי ביותר לכפול**
- `GET /payment-pages` (`pages:read`; `page`, `pageSize`, `activeOnly`) ו-`GET /payment-pages/{pageNumber}` → `id`, **`number`** (=ה-`pageNumber`), `numberLabel` (6 ספרות לתצוגה), **`publicId`** (המזהה בכתובת `/pay/{publicId}`), `name`, `description`, `isActive`, `archivedAt`, `categoryName`, `logoPath`, `pageType`, `iframeType`, `defaultSumMinor`, `defaultCurrency`, `currencies`, `settings`, `hasSmooveKey`, `smooveKeyLast4`, `createdAt`, `updatedAt`.
- `POST /payment-pages` (`pages:write`) — יוצר לינק (רק `name` חובה; **נוצר מושהה** אלא אם `isActive: true`). שדות עיקריים:
  - `pageType` (1 לינק לתשלום · 2 מוטמע באתר (iframe) · 3 שמירת אמצעי תשלום), `iframeType` (רק עם `pageType` 2: 1 תשלום · 2 שמירת אמצעי), `category`.
  - `settings.general.*`: `defaultLanguage` (1 עב · 2 אנג · 3 ספר · 4 צרפ · 5 רוסית), `pageTitle`, `pageDescription`, `startDate`, `endDate`, `submitButtonText`, `showShareButton`, `shareButtonText`, `paymentSectionFirst`, `showSiteRegulations`.
  - `settings.design.*`: `adUrl`, `topBanner`.
  - `settings.payment.*`: **`paymentTypes`** (1 אשראי · 2 תשלומים · 3 הו"ק אשראי · 4 תשלומים בהו"ק · 5 הו"ק בנקאית · 6 ביט · 10 מזומן · 11 העברה בקליק), `paymentFields` (`fieldId` 1 תאריך · 2 CVV · 3 סכום · 4 מטבע · 5 עבור · 6 תאריך חיוב; `option` 1 חובה · 2 מוסתר · 3 רשות · 4 קריאה בלבד; `index`; `defaultValue`), `showSwipeCardButton`, `defaultCurrency`, `currencies`, `saveMethods`, `sum{defaultSumMinor,minSumMinor,maxSumMinor,defaultNumPayments,maxNumPayments,disableChangeNumberPayments,defaultDate}`.
  - `settings.payer.*`: `customerFields` (`fieldId` 1 שם מלא · 2 פרטי · 3 משפחה · 4 ת"ז · 5 טלפון · 6 נייד · 8 מייל · 9 כתובת · 14 עיר · 15 הערה · 16 קבוצה), `showExtendedName`, `commentLabel`, `defaultComment`, `defaultGroup`, `groupValues`, `allowDifferentNameForDocument`, `customFieldOptions`.
  - `settings.products.tabularDesign`.
  - **`settings.actionsAfterSending.*`**: `urlAfterSuccess`, `textAfterSuccess`, `urlAfterFailed`, **`actionUrlAfterTransaction`** ("כתובת שהשרת שלנו פונה אליה אחרי כל עסקה בלינק. חייבת https ושרת ציבורי"), **`getParametersInActionUrl`** ("true = פרטי העסקה נשלחים לכתובת הפעולה בשורת הכתובת (GET)"), `showReceiptAfterPayment`, **`embedOrigins`** ("האתרים שמותר להם להטמיע את הדף (https בלבד, עד 5)… **ריק = אסור להטמיע**").
  - `receipt.*`: `receiptProductionMode` (0 מיידית · 3 מרוכזת · 2 ללא), `ezCountDocType`, `ezCountLanguage`, `ezCountUserUuid`, `receiptFor`, `receiptForCash`, `mailToClient`, `notifyCompanyEachTransaction`, `confirmMailRecipients`, `notifyStandingOrderEnd`, `standingOrderEndMailToPayer`, `standingOrderEndMailRecipients`.
  - `amounts.*`: `defaultMinor`, `minMinor`, `maxMinor`, `maxNumPayments`. `isActive`.
  - ❓ שמות הפרמטרים ש-`actionUrlAfterTransaction` שולח (ב-GET או POST) **לא מתועדים**.
- **`POST /payment-pages/{pageNumber}/links` — קישור אישי** (`pages:write`, מחליף `GetLinkToken`) (עמ' 96–99). "הפרטים מוצפנים בקישור, ואי אפשר לשנות אותם". כל השדות רשות:

| שדה | תיאור |
|---|---|
| `apiIdentity` | לקוח קיים (פרטים ימולאו מהרשומה). לא יחד עם `payer` |
| `payer.name` / `payer.email` / `payer.phone` | מילוי מראש למי שאינו לקוח; לא נפתח לקוח עד שמשלם |
| `amountMinor` | סכום **נעול** באגורות (לא בדף שמירת אמצעי) |
| `expiresInDays` | 1–90, ברירת מחדל 30. לא עם `expiresInMinutes` |
| `expiresInMinutes` | 10–1440 |
| `clientReferenceId` | נחתם בקישור; כל תשלום **והו"ק** דרכו נושאים אותו |
| `metadata` | עד 20 זוגות; נחתם; חוזר ב-Webhooks |
| `appearance.*` | `colorPrimary`, `colorText`, `colorBackground` (או `transparent`), `colorField`, `colorBorder`, `fieldBorder` (`none`/`box`/`bottom`), `borderWidth` (1–3), `fontFamily`, `fontUrl` (woff/woff2 https מאתר שברשימה), `fontSize` (12–22), `borderRadius` (0–24), `fieldHeight` (36–60), `showHeader`, **`language`** (`he`/`en`/`es`/`fr`/`ru`). ערך לא תקין → 400. אין CSS חופשי |
| `returnUrls.success` | "לאן המשלם עובר אחרי תשלום שעבר… **לא מצורף אליה שום פרמטר**" |
| `returnUrls.failure` / `returnUrls.cancel` | אחרי סירוב / "חזרה לאתר בלי לשלם" |
| `currency` | המטבע היחיד של התשלום (חייב להיות מטבע שהדף מקבל, אחרת 422) |
| `payOnce` | מונע חיוב כפול על אותו `clientReferenceId` (חובה לשלוח אותו). אם כבר עברה עסקה → 422, אם בתהליך → 409. **לתשלום מיידי בלבד** |

תשובה `201`: `url` (כתובת הדף עם `?t=`), `pageNumber`, `expiresAt`. קודים: 201/400/401/403/404/422/429.
**❗ אין בקישור האישי שדה למספר חודשי הו"ק / `chargeDay` / `numPayments`.**

### 3.13 הטמעה (iframe) ושדות כרטיס (עמ' 12–13, 20–22)
- **iframe:** `<iframe id="kesher-page" src="https://…/pay/{publicId}?t=…" width="100%" height="620" frameborder="0">`. ערך שונה לכל מבקר → השרת יוצר קישור אישי ושם `url` ב-`src`. קוד מהלשונית: הפרמטרים נעולים ו"קוד מהלשונית לא פג".
- **עיצוב חי:** `contentWindow.postMessage({ type: 'kesher:appearance', appearance: {…} }, 'https://new.kesherhk.info')` — רק מאתר שברשימת האתרים של הלינק.
- **שדות כרטיס מעוצבים** (`Kesher.fields({ url, style }).mount('#…')`, `card.submit()` → `reference` חד-פעמי + 4 ספרות; אירוע `kesher:cardReady`): דורש לינק מסוג "שמירת אמצעי תשלום" עם האתר תחת "הטמעה באתר חיצוני". הסקריפט עם גרסה קבועה ו-SRI. השרת שלנו קורא ל-`POST /payments` עם `method.cardReference`. סגנון: רשימה סגורה (`font`, `fontUrl`, `fontSize`, `color`, `placeholderColor`, `background`, `borderColor`, `focusColor`, `errorColor`, `borderWidth`, `borderStyle` box/bottom, `radius`, `height`, `gap`, `layout` stack/row, `labels`).
- "עדכון ההזמנה: מאמתים את החתימה, ומשווים סכום ומטבע להזמנה לפני שמסמנים 'שולם'" (עמ' 20).

### 3.14 כלים (עמ' 101–106)
`POST /tokens/check-card` (`card.number` → `valid`, `brand`, `brandCode`, `last4`) · `POST /customers/{apiIdentity}/voice-code` (`code` 5 ספרות → `sent`, `remainingToday`; מנוי SMS) · `POST /integrations/ezcount` (`documentType` → `success`, `errorMessage`) · `GET /banks` · `POST /companies` (`name`, `taxId`, `email`, `phone1`, `companyType`, `address`, `city`, `country` → `companyCode`, `status: pendingApproval`; מפתח מנהל קשר בלבד).

### 3.15 סוכני AI / OAuth (עמ' 107–108)
MCP: `https://new.kesherhk.info/api/v1/mcp` (OAuth מומלץ, או מפתח עם `mcp-remote --header "Authorization: Bearer sk_live_…"`). OAuth: `GET /.well-known/oauth-authorization-server`, `GET /.well-known/oauth-protected-resource/api/v1/mcp`, `POST /api/oauth/register` (רישום דינמי), `GET /api/oauth/authorize`, `POST /api/oauth/token` (access token לשעה, refresh מתחלף). ניתוק: מפתחים › אפליקציות מחוברות. (לא רלוונטי מיידית לכפול; אפשרות עתידית לחיבור ארגונים בלי להעתיק מפתח.)

---

## 4. האינטגרציה הנוכחית שלנו — מפה

**ארכיטקטורה היום (מנגנון חי):**
1. מנהל הארגון מדביק כתובות דפי תשלום של קשר בהגדרות (`organizations.kesher_page_url`, `kesher_url_hok`, `kesher_url_bit`, `kesher_url_bank`, `kesher_page_url_en`, `kesher_url_hok_en`; אפשרות override לקמפיין ב-`campaign.settings.payment.urls`). ערכים כיום בפורמט `https://ultra.kesherhk.info/external/paymentPage/<id>`.
2. `DonationModal` מוסיף לכתובת פרמטרי query (`total`, `firstname`, `lastname`, `tel`, `mail`, `comment`, `group`, `numpayment`, `credittype=4`, `addactiondata=campaignId|groupSlug`, `successurl=/<slug>/thanks?dn=…&dp=…&de=…&dd=…&dg=…&dpt=hok&dmo=…&dma=…`) וטוען ב-iframe. ביט בנייד → redirect של כל הדף.
3. לפני היציאה נשמר "intent" (`/api/donations/intent`) עם טלפון/סכום/שדות מותאמים.
4. קשר קוראים ל-`/api/webhooks/kesher` (כתובת **אחת משותפת לכל הארגונים**, מוגדרת אצל כל ארגון ב"הגדרות חברה ← שירותי MRC כללי ← Webhook URL"), בשני פורמטים: **A** (GET: `isSucces`, `transactionNumber`, `total`, `addData`, `obligationRef`, `moreData`) ו-**B** (POST: `Customer{FirstName,LastName,Phone,Mail}`, `Obligation{Sum,ObligationReference,ObligationStatus,ChargeDay,StartDate,NumPayments,PaymentPageNum}`), ועוד legacy (`KesherStatus` 4/11).
5. דף התודה **גם** רושם את התרומה מתוך פרמטרי ה-URL (`transactionNumber`, `total`, `receiptLink`, `dn`…), upsert לפי `kesher_transaction_id`.
6. אין מפתחות API של קשר לרוב הארגונים (רק כתובות). זיכוי אוטומטי עובד רק לארגון עם `kesher_connections` (user/password של ה-API הישן).

**קוד מת/legacy שנמצא:** `components/donation/DonationFlow.tsx` לא מיובא בשום מקום ⇒ `app/api/payments/init/route.ts`, `app/api/payments/status/route.ts` ו-`getLinkToken` ב-`lib/kesher/client.ts` לא בשימוש. `lib/kesher/webhook.ts` (`parseKesherPayload`, `verifySignature`) ו-`lib/kesher/iframe.ts` (`buildKesherIframeUrl`) לא מיובאים מחוץ ל-`lib/kesher/`. `app/(dashboard)/settings/payment/page.tsx` (עם `kesher_page_id`, `kesher_webhook_secret`) לא מקושר מה-Sidebar (שמקשר ל-`/settings/kesher`).

---

## 5. השוואה ישן מול חדש — כל נקודת מגע בקוד

סדר לפי חומרה. "סיכון" = מה קורה אם לא משנים ואם הישן יכובה.

| # | מקום (file:line) | מה עושה היום | מה צריך לשנות ב-API החדש | סיכון אם לא משנים |
|---|---|---|---|---|
| 1 | `app/api/webhooks/kesher/route.ts:256-287` (`POST`/`GET`) | מקבל POST/GET לא חתום, מאמת רק `?key=` (אופציונלי), תמיד מחזיר 200, מעבד סינכרונית | נתיב/ענף חדש ל-v1: לקרוא raw body, לזהות את הארגון (למשל `?org=<id>` או `/api/webhooks/kesher/[orgId]`), לאמת `Kesher-Webhook-Signature` מול סוד הארגון, לדחות timestamp >5 דק', dedup לפי `Kesher-Webhook-Id`, להחזיר 2xx **תוך 10 שניות** (להעביר SMS/מיילים ל-`after()`/תור). שגיאת עיבוד → 5xx כדי לקבל retry | **קריטי:** אם קשר עוברים ל-Webhooks החדשים בלבד — אף תרומה לא נרשמת. עיבוד איטי (>10ש') → retries וחסימת תור הודעות של אותו לקוח; 24 שעות כישלון → הכתובת נחסמת |
| 2 | `route.ts:108-212` (Format A) | מזהה `isSucces`/`transactionNumber`, קמפיין מ-`addData` (`campaignId\|group`), סכום מ-`total` (כשקלים), `obligationRef` | לטפל ב-`type === 'transaction.succeeded'`; קמפיין/קבוצה מ-`data.object.metadata` / `clientReferenceId`; סכום = `amountMinor/100`; מזהה = `uniqueRef` + `id`; הו"ק לפי `obligationUniqueRef`/`obligationId`; לבדוק `currency` | **קריטי:** אין `isSucces`/`addData` בפורמט החדש → "ignored: unrecognized" לכל תרומה |
| 3 | `route.ts:35-100` (`recordObligationHok`, Format B) | רושם הו"ק מאירוע `Customer`+`Obligation`, מנתב לקמפיין לפי **התאמת טלפון ל-intent** מ-3 ימים אחרונים | `obligation.created` עם `data.object` של הו"ק: `uniqueRef`, `amountMinor`, `numPayments` (9999 = ללא הגבלה), `chargeDay`, `startDate` (ISO, לא `DD/MM/YYYY`), `status` (`active`/`waitingBankAuth`…), `clientReferenceId`, `metadata`, `payerName`. ניתוב לפי metadata במקום טלפון | **קריטי** להו"ק: הו"ק עם חיוב ראשון עתידי לא יירשם; `ObligationStatus===1` כבר לא קיים |
| 4 | `route.ts:130-168` (העשרת שם תורם מ-`webhook_logs` + intent לפי סכום/זמן) | ניחוש שם תורם לפי סכום בחלון 12–90 דק' | `data.object.payerName` / `payerPhone` / `payerEmail` (לפי "כמו ב-GET"); אפשר להשאיר fallback ל-intent לפי `clientReferenceId` (= intent id) — **התאמה מדויקת** במקום ניחוש | בינוני: שמות שגויים/חסרים; עם החדש אפשר לבטל את הניחוש לגמרי |
| 5 | `route.ts:7,220-235` (`SUCCESS_CODES` 4/11, legacy) | פורמט `KesherStatus` ישן | להסיר אחרי המעבר | נמוך |
| 6 | `route.ts:180-186` + `supabase/schema.sql:114` (`kesher_transaction_id text UNIQUE`) | מזהה עסקה ייחודי **גלובלית** (משותף גם לנדרים/CardCom/Stripe) | ❓ האם `asmachta` ייחודי בין חברות שונות בקשר? (בדוגמאות: `"001696"`, `"100482"`). להגן: לשמור `kesher:<uuid>` או `<orgId>:<asmachta>`, ולשמור גם את ה-UUID `id` לזיכויים | **גבוה:** אם אסמכתא מתנגשת בין שני ארגונים — התרומה של השני תיחשב "duplicate" ולא תירשם |
| 7 | `app/(public)/[slug]/DonationModal.tsx:502-568` (`buildPaymentUrl`) | מדביק פרמטרי query לכתובת סטטית | ❓ אם `/pay/{publicId}` לא מקבל query params: לקרוא לשרת (route חדש) שיוצר `POST /payment-pages/{pageNumber}/links` עם `amountMinor`, `payer{name,email,phone}`, `clientReferenceId` (intent id), `metadata{campaign,group,method,months,dedication}`, `returnUrls`, `appearance{colorPrimary,language,showHeader}`, `payOnce` (חד-פעמי). להשתמש ב-`url` שחוזר | **קריטי:** אם הכתובת הישנה כבויה — iframe ריק / שגיאה; אם החדשה מתעלמת מהפרמטרים — סכום לא ממולא ו**תרומה לא משויכת לקמפיין** |
| 8 | `DonationModal.tsx:531-535` (`numpayment`, `credittype=4`) | התורם בוחר מספר חודשי הו"ק בכפול | **אין שדה כזה בקישור האישי.** אפשרויות: לינק נפרד עם `settings.payment.sum.defaultNumPayments`/`maxNumPayments`, או לתת לתורם לבחור בדף קשר, או בעתיד `POST /payments` עם `chargeDay`+`numPayments` (דורש שדות כרטיס של קשר + `payments:write`/`obligations:write`). ❓ לשאול את קשר | **גבוה:** מספר החודשים שהתורם בחר לא יועבר; סכום ההתחייבות שנרשם (חודשי × חודשים) ישתבש |
| 9 | `DonationModal.tsx:540` + `app/(public)/[slug]/donate/DonateClient.tsx:69` (`addactiondata`) | `campaignId\|groupSlug` | `clientReferenceId` לא מתיר `\|` (מותר: לועזית, ספרות, `- _ . / # :`). לעבור ל-`metadata` (ערכים עד 200 תווים, גם עברית) | גבוה: ולידציה 400 / אובדן ניתוב |
| 10 | `DonationModal.tsx:214-219` (`getActiveUrl`) + `DonationModal.tsx:1055-1093` (iframe) | בחירת URL לפי אמצעי/שפה; iframe `allow="payment"` | לבחור `pageNumber` לפי אמצעי; לשלוח `appearance.language: 'en'` במקום דף אנגלי נפרד (❓ האם כותרת/תיאור הדף מתורגמים); **להוסיף את `https://www.kafool.com` (ו-`https://kafool.com` + דומיינים מותאמים) ל-`embedOrigins` של כל לינק** | **קריטי:** "ריק = אסור להטמיע" → ה-iframe ייחסם |
| 11 | `DonationModal.tsx:481-486` (`startBit`) | redirect של כל הדף לדף ביט הסטטי | קישור אישי על לינק שמאפשר ביט (`paymentTypes` כולל 6) + redirect מלא; או `POST /payments` `{type:'bit', phone}` → `redirectUrl` (דורש `payments:write`; "המשלם מקבל קישור ב-SMS") | גבוה: ביט בנייד יישבר עם הכתובת הישנה |
| 12 | `app/(public)/[slug]/thanks/page.tsx:41-50, 52-115` | רושם תרומה "completed" מתוך `transactionNumber`/`total`/`receiptLink`/`dn`… ב-URL (upsert) | ב-`returnUrls.success` "לא מצורף שום פרמטר" → לשים ב-URL שלנו את ה-intent id (`/thanks?ref=<intentId>`, נחתם בקישור), ולאמת מול DB (שנרשם ב-webhook) או `GET /transactions?clientReferenceId=` בצד שרת. **להפסיק לרשום תרומה מפרמטרי URL** | **גבוה:** דף התודה לא יזהה תרומה (ספינר אינסופי, אין SMS). בנוסף זה היום **חור אבטחה** — כל אחד יכול לזייף URL ולרשום תרומה "completed" |
| 13 | `thanks/page.tsx:48` (`total` כאגורות) מול `route.ts:119` (`total` כשקלים) | פירוש סותר של אותו שדה | ב-v1 הכל `amountMinor` (אגורות) → לחלק ב-100 במקום אחד | בינוני: סכומים ×100 או ÷100 |
| 14 | `thanks/page.tsx:223-233` + `thanks/ThanksClient.tsx:109-130` + `app/api/donations/verify/route.ts:19-33` | אימות לפי `kesher_transaction_id = transactionNumber`, או טלפון+סכום לביט | לאמת לפי `clientReferenceId` (intent id) → עמודה/שדה חדש בתרומה | גבוה: אין `transactionNumber` ב-return URL |
| 15 | `app/api/donations/intent/route.ts` | שומר intent; ההתאמה בדיעבד לפי (campaign, phone, amount) | להחזיר `intentId` ולהשתמש בו כ-`clientReferenceId` | בינוני (שיפור מהותי באמינות) |
| 16 | `lib/kesher/client.ts:84-107` (`callKesher`) | `ConnectToKesher` עם `userName`/`password`/`func`, `format:'json'` | לקוח REST חדש: `fetch(${base}/…, { headers: { Authorization: 'Bearer '+key } })`, טיפול ב-`error.code`, `202 pending_approval`, `429`, `Request-Id` ללוג | גבוה לזיכויים |
| 17 | `lib/kesher/client.ts:165-182` (`refundKesherTransaction`) + `app/api/campaigns/[id]/refund/route.ts:25-41` | `CreditTransaction` עם `transactionNum`, `sum` **בשקלים** | `POST /transactions/{asmachta}/refund` עם `amountMinor` = `Math.round(amount*100)`; תשובה `success/code/message`; לטפל ב-`409 ambiguous_reference` (לשלוח UUID `id`), `202` (pending approval), `422` (לא ניתן לזיכוי → `void` אם לא שודר) | גבוה: כפתור "זיכוי" יפסיק לעבוד; סכום חלקי ישלח ×1/100 אם לא ממירים |
| 18 | `lib/kesher/crypto.ts:2-22` | XOR עם מפתח ברירת מחדל קבוע בקוד (`'kafool-default-key-32chars-padded'`) | **אסור** לאחסן מפתחות `sk_live_` כך. AES-256-GCM עם env חובה (בלי default), או Supabase Vault; לא לחשוף לקריאת client | **קריטי (אבטחה):** מפתח `sk_live` מאפשר חיובים/זיכויים בכסף אמיתי |
| 19 | `lib/kesher/client.ts:35-81` (`getKesherCredentials`) + `supabase/migrations/001_kesher_payment_module.sql` (`kesher_connections`: `kesher_username`, `kesher_password_encrypted`, `project_number`, `payment_page_id`) | אישורי API ישן | טבלה/עמודות חדשות: `api_key_encrypted`, `api_key_last4`, `webhook_secret_encrypted`, `page_number_one_time/hok/bit/bank` (או JSON), `api_mode` (`legacy`\|`v1`). RLS: אין SELECT לסוד מה-client | גבוה |
| 20 | `lib/kesher/client.ts:110-155` (`getLinkToken`) + `app/api/payments/init/route.ts` + `app/api/payments/status/route.ts` + `components/donation/DonationFlow.tsx` | `GetLinkToken` עם `PaymentPageId.request`, `Total.request` (שקלים) וכו' — **קוד מת** | למחוק, או לשכתב כבסיס ל-`POST /payment-pages/{pageNumber}/links` | נמוך (לא בשימוש) |
| 21 | `lib/kesher/webhook.ts` (כל הקובץ), `lib/kesher/iframe.ts:50-80` | parser + `verifySignature` (HMAC על body בלבד, "skip if not configured" → מחזיר `true`!) — לא בשימוש | להחליף ב-`verifyKesherWebhook` מה-PDF (id.ts.body, `v1=`, חלון 300ש', ריבוי חתימות). **לא** להחזיר `true` כשאין סוד | בינוני: אם מישהו יחבר את הקוד הישן — אימות מזויף |
| 22 | `lib/webhook-auth.ts:19-25` (`WEBHOOK_SECRET` / `?key=`) | סוד משותף ב-URL | להשאיר לנדרים; לקשר v1 החתימה מחליפה אותו. ❓ האם קשר מכבדים query string בכתובת ה-Webhook | נמוך |
| 23 | `app/(dashboard)/settings/kesher/page.tsx:26-34, 68-72, 186-209, 236-290` | שמירת 6 כתובות; הוראות "הגדרות חברה ← שירותי MRC כללי ← Webhook URL"; כתובת webhook משותפת | שדות חדשים: מפתח API (write-only), סוד webhook (write-only), `pageNumber` לכל אמצעי (או בחירה מ-`GET /payment-pages`), בדיקת חיבור (`GET /payment-pages`). הוראות חדשות: "מפתחים → Webhooks" עם כתובת ייעודית לארגון; "הטמעה באתר חיצוני" → `embedOrigins` | גבוה: מנהלים יגדירו לפי הוראות ישנות |
| 24 | `app/(public)/[slug]/page.tsx:97,137-140,152,173-174` + `app/(public)/[slug]/g/[groupSlug]/page.tsx:83,145-148` | שולפים `kesher_page_url`, `kesher_url_*` ומעבירים ל-client | ב-v1: לא להעביר כתובות; להעביר רק אילו אמצעים זמינים, והכתובת נוצרת בשרת לפי בקשה | בינוני |
| 25 | `lib/payment.ts:21` + `app/(dashboard)/campaigns/[id]/settings/page.tsx:69,135` | override של כתובות לקמפיין (`one_time`,`hok`,`bit`,`bank`,`*_en`) | override של `pageNumber` לקמפיין (למשל דף "תשלום" לעמודי מכירה) | בינוני |
| 26 | `app/(public)/[slug]/donate/page.tsx:31,38` + `donate/DonateClient.tsx:56-75` | זרימה ישנה (`/donate`) עם `total`, `firstName`, `tel`, `addactiondata`, `successurl` | לאחד עם הזרימה החדשה או להסיר | בינוני (אם הנתיב עדיין נגיש) |
| 27 | `app/(dashboard)/settings/payment/page.tsx:14-70,145-178` | עמוד legacy: `kesher_page_id`, `kesher_page_url` (placeholder `https://kesherhk.info/PaymentPage/...`), `kesher_webhook_secret` | להסיר או לאחד; העמודה `kesher_webhook_secret` (קיימת ב-`supabase/add_kesher_settings.sql`) יכולה לשמש לסוד `whsec_` — אבל מוצפן ולא קריא ל-client | נמוך |
| 28 | `app/api/campaigns/[id]/send-receipt/route.ts:9-17`, `campaigns/[id]/donors/DonorsClient.tsx:56-60`, `campaigns/[id]/orders/OrdersClient.tsx:202-205` | קישור קבלה מ-`receipt_url` או `kesher_raw.receiptLink/…` | ב-v1 אין `receiptLink` ב-URL: לשמור `pdfLink` מאירוע `receipt.issued` (התאמה לפי `transactionId` = UUID העסקה) או `GET /receipts` | בינוני: אין קבלות בתרומות חדשות |
| 29 | `app/api/super-admin/recover-hoks/route.ts` + `super-admin/tools/RecoverHoksAdmin.tsx` | שחזור ידני של הו"ק שלא הגיע עליהם callback | להחליף בסנכרון אוטומטי: `GET /obligations?from=…` / `GET /events?types=obligation.created` (דורש `obligations:read`/`events:read`) | נמוך (כלי עזר) — אבל הזדמנות לבטל עבודה ידנית |
| 30 | `donations.kesher_obligation_ref` (`route.ts:16-24, 91`) | dedup הו"ק בין אירוע הקמה לחיוב ראשון | `obligationUniqueRef` בעסקה = `uniqueRef` של ההוראה; עדיף לשמור גם `obligationId` (UUID) | בינוני |
| 31 | אין טיפול באירועי זיכוי/ביטול/ביטול הו"ק | זיכוי שבוצע בממשק קשר לא משתקף בכפול | `transaction.refunded`/`transaction.voided` → לעדכן `payment_status='refunded'`; `obligation.cancelled`/`ended` → לסמן בהו"ק (החלטה מוצרית איך זה משפיע על הסכום שנאסף) | נמוך→בינוני (שיפור) |
| 32 | `app/api/agent/route.ts:195`, `DonorsClient.tsx:86-101,205,315,1191`, `OrdersClient.tsx:197` | משתמשים ב-`kesher_transaction_id` כסימן "תרומה מקוונת" | ללא שינוי אם ממשיכים למלא את העמודה | נמוך |

---

## 6. צ'קליסט מעבר (לפי עדיפות)

### P0 — לפני הכל: לברר מול קשר (חוסם החלטה)
1. **תאריך כיבוי** ה-API הישן, הדפים הישנים (`ultra.kesherhk.info/external/paymentPage/<id>`, `kesherhk.info/PaymentPage/...`) וה-Webhook הישן ("שירותי MRC כללי").
2. **האם דפי התשלום הקיימים מועברים אוטומטית?** באיזו כתובת (`/pay/{publicId}`)? האם הכתובת הישנה תפנה (redirect) לחדשה?
3. **האם דף `/pay/{publicId}` מקבל פרמטרי query** כמו היום (`total`, `firstname`, `lastname`, `tel`, `mail`, `comment`, `numpayment`, `credittype`, `addactiondata`, `successurl`)? אם כן — איך מעבירים `clientReferenceId`/`metadata` ב-URL ("בכתובת הלינק" מוזכר בעמ' 45/65 בלי פירוט).
4. **Callbacks ישנים:** האם `actionUrlAfterTransaction` + `getParametersInActionUrl` (עמ' 92) שולחים את אותם שמות פרמטרים של היום (`isSucces`, `transactionNumber`, `total`, `addData`, `obligationRef`)? האם ה-Webhook של MRC (פורמט `Customer`/`Obligation`) ממשיך?
5. **`successurl` של דף רגיל** (`urlAfterSuccess`): האם מצורפים פרמטרים (`transactionNumber`, `total`, `receiptLink`)? (לקישור אישי ה-PDF אומר שלא.)
6. **הו"ק בקישור אישי:** איך קובעים מספר חודשים מראש (אין `numPayments` ב-`/links`)?
7. **ייחודיות `asmachta`** — בין חברות, ומול מספרי העסקאות הישנים.
8. **Handshake** של "כתובת לעדכונים" ברמת לינק (עמ' 20) — פורמט מדויק. והאם ל-Webhooks הכלליים (1.8) יש handshake.
9. האם כתובת Webhook יכולה לכלול query string (`?org=`), והאם אותה כתובת יכולה להירשם אצל כמה חברות.
10. האם `data.object` של `transaction.succeeded` כולל תמיד `payerName`/`payerPhone`/`payerEmail`, `obligationUniqueRef`, `metadata`. לבקש payload אמיתי לדוגמה לכל אחד: `transaction.succeeded` (אשראי/ביט/הו"ק), `obligation.created`, `transaction.refunded`, `receipt.issued`.
11. רשימת ערכי `status` של עסקה, משמעות `code` 944, ומשמעות "409-" בטבלת קודי הסליקה.
12. מספרי כרטיסי ניסיון ל-`sk_test_`, והאם יש לינקים/דפי ניסיון.
13. האם `appearance.language: 'en'` מתרגם גם כותרת/תיאור/תוויות (כדי לוותר על `kesher_page_url_en`/`kesher_url_hok_en`).

### P1 — קוד (חובה לפני הכיבוי)
1. **Webhook v1** (טבלה #1–#5, #30): route חדש (למשל `app/api/webhooks/kesher/v1/[orgId]/route.ts`) — raw body → `verifyKesherWebhook` מול סוד הארגון → dedup לפי `Kesher-Webhook-Id` (unique index ב-`webhook_logs` או טבלה חדשה) → 200 מהיר → עיבוד (`after()`/רקע). טיפול: `transaction.succeeded`, `obligation.created`; לוג לכל השאר. להשאיר את ה-route הישן פעיל במקביל עד הכיבוי.
2. **יצירת קישור אישי בשרת** (טבלה #7–#11): route חדש (למשל `POST /api/payments/kesher/link`) שמקבל intent id + אמצעי, בוחר `pageNumber` (ארגון/קמפיין), קורא `POST /payment-pages/{pageNumber}/links` עם `amountMinor`, `payer`, `clientReferenceId=<intentId>`, `metadata{campaignId, group, method, months}`, `returnUrls{success:/<slug>/thanks?ref=<intentId>, failure, cancel}`, `appearance{colorPrimary, language, showHeader:false}`, `payOnce:true` לחד-פעמי, `expiresInMinutes`. `DonationModal` טוען את ה-`url` ב-iframe (או redirect בביט).
3. **דף תודה** (טבלה #12–#14): אימות לפי `ref` (intent id) מול DB / `GET /transactions?clientReferenceId=`; הסרת הרישום מפרמטרי URL לזרימת v1.
4. **מבנה נתונים** (טבלה #6, #19): עמודות לתרומה — `kesher_txn_uuid`, `client_reference_id` (או ב-`custom_data`); לארגון — מפתח API + סוד webhook **מוצפנים כראוי** (טבלה #18) + `pageNumber` לכל אמצעי + `kesher_api_mode`. מיגרציה additive.
5. **זיכוי** (טבלה #16–#17): לקוח REST + `POST /transactions/{asmachta}/refund` באגורות, טיפול ב-409/202/422.
6. **סכומים:** כל מקום שממיר — `amountMinor/100` נכנס, `Math.round(x*100)` יוצא.
7. **Feature flag לכל ארגון** (`kesher_api_mode`): `legacy` (כמו היום) / `v1`, כדי להעביר ארגון-ארגון ולחזור אחורה.

### P1 — הגדרות לכל ארגון (אצל קשר, ע"י מנהל הארגון)
1. ליצור **מפתח API חי** (מפתחים → מפתח חדש) עם scopes מינימליים: `pages:read`, `pages:write`, `transactions:read`, `obligations:read`, `events:read`, `receipts:read`, `refunds:write` (רק אם רוצים זיכוי מכפול). **לכבות** "פעולות כסף ימתינו לאישור". להעביר לכפול דרך שדה write-only.
2. להגדיר **Webhook** (מפתחים → Webhooks) לכתובת הייעודית לארגון, עם אירועים `transaction.*`, `obligation.*` (ו-`receipt.issued` אם רוצים קבלות); להעתיק את סוד `whsec_` לכפול (מוצג פעם אחת).
3. לכל לינק תשלום שבשימוש (חד-פעמי, הו"ק, ביט, העברה): להוסיף ל-`embedOrigins` ("הטמעה באתר חיצוני") את `https://www.kafool.com`, `https://kafool.com` (ודומיינים מותאמים אם יש — עד 5).
4. לרשום את `pageNumber` של כל לינק (או לבחור ברשימה ש-Kafool ימשוך מ-`GET /payment-pages`).
5. לוודא שה-`paymentTypes` של כל לינק נכונים (6 = ביט, 3/4 = הו"ק אשראי, 5 = הו"ק בנקאית) ושהלינק `isActive`.

### P2 — אחרי המעבר
1. סנכרון יזום כל כמה דקות (cron) דרך `GET /events?since=…` — רשת ביטחון ל-Webhook שפוספס (תחליף ל-`recover-hoks`).
2. טיפול ב-`transaction.refunded`/`voided`, `obligation.cancelled`/`ended`/`paused`, `transaction.returned` (חזרה ממס"ב).
3. קבלות: `receipt.issued` → `receipt_url = pdfLink`.
4. מחיקת קוד מת (טבלה #20–#21, #26–#27) ושל ענף ה-legacy ב-webhook.
5. (אופציונלי) תשלום בתוך הטופס של כפול: `Kesher.fields` + `POST /payments` — מאפשר הו"ק עם מספר חודשים מדויק וביט ישיר (`redirectUrl`), אבל דורש `payments:write`/`obligations:write` והרבה יותר אחריות.

---

## 7. שאלות פתוחות / אי-בהירויות ב-PDF

- אין תאריך כיבוי / migration timeline בכלל.
- אין תיעוד לפורמט הקריאה של `actionUrlAfterTransaction` (שמות פרמטרים, GET/POST, חתימה).
- אין תיעוד ל-handshake של "כתובת לעדכונים" ברמת לינק (עמ' 20: "אנחנו שולחים אליה קוד, והשרת שלכם צריך להחזיר אותו").
- עמ' 21 מכיל שבר משפט "…ה מחזירה 410." ללא הקשר ברור (ייתכן: כתובת/קישור שבוטל מחזיר 410).
- `GET /pending-actions/{id}` מוזכר בלי סכמת תשובה.
- קוד הסליקה "409-" (עמ' 9) — לא ברור אם זה `-409` או `409`.
- `code: 944` מופיע בתשובות הצלחה של refund/void בלי הסבר.
- `originTransactionId` מוזכר (עמ' 65) אך לא מופיע ברשימת 38 השדות של `GET /transactions`.
- `currency` מוחזר לפעמים כמחרוזת (`"shekel"`) ולפעמים כמספר (`1`) — לטפל בשניהם.
- `docType` בדוגמת `GET /receipts` הוא `1` למרות שהטבלה מתחילה ב-100 — דוגמה בלבד.
- `bank-mandates` מחזיר `amountShekels` (שקלים!) בניגוד לכלל "תמיד באגורות".
- דוגמת `GET /payment-pages/{pageNumber}` ב-cURL משתמשת ב-UUID בנתיב בעוד שהפרמטר מתואר כמספר הלינק — ❓ אילו ערכים מתקבלים.
- הדוגמה של `PATCH /obligations/{asmachta}/status` שולחת `paused` ומקבלת `active` — דוגמה בלבד.
- `POST /tokens` "יוצא משימוש" (410 כשהכספת פעילה) — לא רלוונטי לנו כל עוד לא נוגעים במספרי כרטיס.
