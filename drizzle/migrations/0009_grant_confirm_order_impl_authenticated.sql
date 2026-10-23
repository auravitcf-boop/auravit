GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.confirm_order_by_token_impl(text,text,text,text,integer,text,text,text,text,text,text,text,text,text,text,text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.get_order_by_token_impl(text) TO anon, authenticated;