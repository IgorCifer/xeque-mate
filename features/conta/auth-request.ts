type AuthResponse = {
  error: { message?: string; status?: number; code?: string } | null;
};

export type AuthRequestFailure = {
  message: string;
  status?: number;
  code?: string;
};

export async function authRequest(
  request: () => Promise<AuthResponse>,
  fallback: string,
): Promise<AuthRequestFailure | null> {
  try {
    const { error } = await request();
    if (!error) return null;
    return {
      message: error.message || fallback,
      status: error.status,
      code: error.code,
    };
  } catch {
    return { message: fallback };
  }
}

export async function authRequestError(
  request: () => Promise<AuthResponse>,
  fallback: string,
): Promise<string | null> {
  const failure = await authRequest(request, fallback);
  return failure ? failure.message : null;
}
