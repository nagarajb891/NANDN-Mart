-- Run as a PostgreSQL administrator in a TEST environment.
-- Replace the password with a strong unique value.
CREATE USER nnmart_app WITH PASSWORD 'REPLACE_WITH_STRONG_PASSWORD';
CREATE DATABASE nnmart_v2_test OWNER nnmart_app;
