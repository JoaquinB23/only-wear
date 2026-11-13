export function validateEnvironment(
  env: NodeJS.ProcessEnv = process.env,
): void {
  if (env.NODE_ENV !== 'production') return;

  const secret = env.JWT_SECRET ?? '';
  if (
    secret.length < 32 ||
    secret.toUpperCase().startsWith('CAMBIAR_') ||
    secret === 'cambiar-por-un-secreto-largo'
  ) {
    throw new Error(
      'En producción, JWT_SECRET debe ser un secreto propio de al menos 32 caracteres.',
    );
  }
}
