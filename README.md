# Game of Life v2

Motor de autómata celular fuertemente tipado, desacoplado de la capa de presentación, *zero-allocation* y sin dependencias de runtime, construido sobre [Bun](https://bun.com).

## Requisitos

- Bun `>= 1.4.5`

## Instalación

```bash
bun install
```

## Scripts disponibles

```bash
bun run lint           # Verifica linting estricto y estilo Allman (0 warnings)
bun run lint:fix       # Auto-formatea en estilo Allman con ESLint
bun run typecheck      # Verifica tipos en modo estricto (bun check)
bun run test           # Ejecuta la suite de pruebas
bun run test:coverage  # Ejecuta pruebas con reporte de cobertura
bun run build          # Genera el bundle en dist/
bun run start          # Ejecuta la aplicación CLI (app.ts)
bun run bench          # Ejecuta los benchmarks de simulación
```

> **Formato:** `eslint --fix` (via `@stylistic/eslint-plugin`) es el único formateador oficial del proyecto para garantizar llaves en estilo **Allman**.
