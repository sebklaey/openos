
-- Developers profile table
CREATE TABLE public.developers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  display_name TEXT,
  company TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.developers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own developer profile" ON public.developers FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own developer profile" ON public.developers FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own developer profile" ON public.developers FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Service role full access developers" ON public.developers FOR ALL USING ((SELECT auth.role()) = 'service_role');

-- API Keys table
CREATE TABLE public.api_keys (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  name TEXT NOT NULL DEFAULT 'Default',
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.api_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own API keys" ON public.api_keys FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own API keys" ON public.api_keys FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own API keys" ON public.api_keys FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own API keys" ON public.api_keys FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Service role full access api_keys" ON public.api_keys FOR ALL USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_api_keys_user_id ON public.api_keys(user_id);
CREATE INDEX idx_api_keys_key_hash ON public.api_keys(key_hash);
CREATE INDEX idx_api_keys_key_prefix ON public.api_keys(key_prefix);

-- Credit balances table
CREATE TABLE public.credit_balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  balance INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own credit balance" ON public.credit_balances FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role full access credit_balances" ON public.credit_balances FOR ALL USING ((SELECT auth.role()) = 'service_role');

-- Credit transactions log
CREATE TABLE public.credit_transactions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  type TEXT NOT NULL DEFAULT 'usage',
  amount INTEGER NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own credit transactions" ON public.credit_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role full access credit_transactions" ON public.credit_transactions FOR ALL USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_credit_transactions_user_id ON public.credit_transactions(user_id);

-- Verification logs
CREATE TABLE public.verification_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  api_key_id UUID REFERENCES public.api_keys(id) ON DELETE SET NULL,
  user_id UUID NOT NULL,
  result TEXT NOT NULL,
  rounds_matched INTEGER NOT NULL DEFAULT 0,
  rounds_total INTEGER NOT NULL DEFAULT 24,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.verification_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own verification logs" ON public.verification_logs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Service role full access verification_logs" ON public.verification_logs FOR ALL USING ((SELECT auth.role()) = 'service_role');

CREATE INDEX idx_verification_logs_user_id ON public.verification_logs(user_id);
CREATE INDEX idx_verification_logs_api_key_id ON public.verification_logs(api_key_id);
CREATE INDEX idx_verification_logs_created_at ON public.verification_logs(created_at);

-- Function to deduct credit atomically
CREATE OR REPLACE FUNCTION public.deduct_credit(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.credit_balances
  SET balance = balance - 1, updated_at = now()
  WHERE user_id = p_user_id AND balance > 0;
  RETURN FOUND;
END;
$$;

-- Auto-create developer profile + credit balance on signup
CREATE OR REPLACE FUNCTION public.handle_new_developer()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.developers (user_id) VALUES (NEW.id);
  INSERT INTO public.credit_balances (user_id, balance) VALUES (NEW.id, 100);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_developer();
