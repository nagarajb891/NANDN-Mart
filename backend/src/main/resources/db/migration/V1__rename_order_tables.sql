-- Rename existing order-related tables in place. PostgreSQL preserves rows,
-- indexes, constraints, and foreign-key references during table renames.
DO $$
BEGIN
    IF to_regclass('public.customer_invoices') IS NOT NULL THEN
        IF to_regclass('public.orders') IS NOT NULL THEN
            RAISE EXCEPTION 'Both customer_invoices and orders exist; refusing to risk order data.';
        END IF;
        ALTER TABLE public.customer_invoices RENAME TO orders;
    END IF;

    IF to_regclass('public.customer_invoice_lines') IS NOT NULL THEN
        IF to_regclass('public.order_items') IS NOT NULL THEN
            RAISE EXCEPTION 'Both customer_invoice_lines and order_items exist; refusing to risk order data.';
        END IF;
        ALTER TABLE public.customer_invoice_lines RENAME TO order_items;
    END IF;

    IF to_regclass('public.billing_order_drafts') IS NOT NULL THEN
        IF to_regclass('public.order_drafts') IS NOT NULL THEN
            RAISE EXCEPTION 'Both billing_order_drafts and order_drafts exist; refusing to risk draft data.';
        END IF;
        ALTER TABLE public.billing_order_drafts RENAME TO order_drafts;
    END IF;

    IF to_regclass('public.customer_returns') IS NOT NULL THEN
        IF to_regclass('public.order_returns') IS NOT NULL THEN
            RAISE EXCEPTION 'Both customer_returns and order_returns exist; refusing to risk return data.';
        END IF;
        ALTER TABLE public.customer_returns RENAME TO order_returns;
    END IF;

    IF to_regclass('public.customer_return_lines') IS NOT NULL THEN
        IF to_regclass('public.order_return_items') IS NOT NULL THEN
            RAISE EXCEPTION 'Both customer_return_lines and order_return_items exist; refusing to risk return data.';
        END IF;
        ALTER TABLE public.customer_return_lines RENAME TO order_return_items;
    END IF;
END $$;
