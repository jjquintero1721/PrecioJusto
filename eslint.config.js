// Análisis estático (ADR-0006, MC-E3): reglas recomendadas con información de tipos y reglas de seguridad.
import js from '@eslint/js';
import security from 'eslint-plugin-security';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/coverage/**', '**/node_modules/**', 'tools/**', 'tests/**', '**/*.config.ts', '**/drizzle/**', 'eslint.config.js', '.dependency-cruiser.cjs'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  security.configs.recommended,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      '@typescript-eslint/consistent-type-imports': ['error', { fixStyle: 'inline-type-imports' }],
      // Los decoradores de NestJS requieren importar clases como valores para la inyección de dependencias.
      '@typescript-eslint/no-extraneous-class': 'off',
      // Falso positivo sistemático: las claves de los accesos indexados están restringidas por tipos
      // (uniones literales, Record con claves cerradas, índices numéricos). Revisado en MC-E3.
      'security/detect-object-injection': 'off',
    },
  },
  {
    files: ['src/api/**/*.ts'],
    rules: { '@typescript-eslint/consistent-type-imports': 'off' },
  },
  {
    files: ['**/*.spec.ts', 'src/api/src/pruebas/**'],
    rules: { '@typescript-eslint/no-unsafe-member-access': 'off', '@typescript-eslint/no-unsafe-assignment': 'off', '@typescript-eslint/no-unsafe-argument': 'off', '@typescript-eslint/no-unsafe-call': 'off', '@typescript-eslint/no-unsafe-return': 'off', 'security/detect-object-injection': 'off', '@typescript-eslint/no-non-null-assertion': 'off' },
  },
);
