Live URL: https://learn-mcp-step-05.nasreen-learn.workers.dev/mcp

# Step 5: Relational Databases aur Normal Forms

## Kya banaya
Stockroom ke sales data ke liye Neon Postgres database (driver: pg). Auth D1 mein hi hai.

Read-only tools:
- `describe_schema`: tables, columns, keys
- `answer_business_question`: tay shuda business sawal (jaise top products)
- `compare_designs`: flat aur normalized design par same sawal

Company signed-in user se aati hai, tool input se nahi.

## Normalization

**Flat table (`staging.flat_sales`)**: customer aur product ki details har row mein repeat hoti hain, aur kuch cells mein do products ("A, B") hain.
- Update anomaly: customer ka city badalne ke liye kai rows badalni parti hain.
- Insert anomaly: order ke baghair naya product add nahi ho sakta.
- Delete anomaly: kisi product ka aakhri order delete karne se product ki info bhi chali jati hai.

**1NF (`staging.sales_1nf`)**: "A, B" wali cell ko do rows banaya. Key `(order_id, product_name)`. Har product ki category aur price single-product rows se li. Assumption: dono products ko us line ki quantity mili.

**2NF**: kuch columns key ke sirf ek hisse par depend karte the.
- Order date aur customer sirf `order_id` par: `orders_2nf`
- Category aur list price sirf `product_name` par: `products_2nf`
- Quantity aur unit price poori key par: `order_items_2nf`

**3NF**: orders mein customer ka naam aur city `customer_email` par depend karte the, jo key nahi hai. Is liye `customers` alag table bani. `categories` ko bhi alag kiya taake category ka naam ek hi jagah ho.

`order_items.unit_price` jaan boojh kar copy hai: catalog price badalne par purani sale na badle.

Har table ki primary aur foreign key mein `org_id` hai, is liye ek company ka record doosri company ke record se link nahi ho sakta.

## ER diagram

```mermaid
erDiagram
    customers ||--o{ orders : places
    categories ||--o{ products : contains
    orders ||--o{ order_items : has
    products ||--o{ order_items : "sold in"

    customers {
        text org_id PK
        int customer_id PK
        text name
        text email
        text city
    }
    categories {
        text org_id PK
        int category_id PK
        text name
    }
    products {
        text org_id PK
        int product_id PK
        int category_id FK
        text name
        numeric list_price
    }
    orders {
        text org_id PK
        int order_id PK
        int customer_id FK
        date order_date
    }
    order_items {
        text org_id PK
        int order_id PK
        int product_id PK
        numeric unit_price
        int quantity
    }
```

## Chalane ka tareeqa
1. `.dev.vars.example` ko dekh kar `.dev.vars` banao.
2. Migrations: `node --env-file=.dev.vars db/migrate.mjs`
3. Seed: `node --env-file=.dev.vars db/seed.mjs <company-id>`
4. Check: `npm run typecheck` aur `npm test`
5. Deploy: `npm run deploy`

## Reflection
1. Seekha: 1NF, 2NF, 3NF se data ek jagah rehta hai aur anomalies kam hoti hain.
2. Mushkil: top products khali aa rahe the. Live server `step-05` branch use karta hai jabke `.dev.vars` dev branch ka tha, is liye sahi branch mein seed kiya.
3. Aage khud seekhungi: indexes aur query plan (`EXPLAIN`).
