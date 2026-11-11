---
name: git-y-entrega
description: Usar antes de commitear, crear una rama, preparar un PR o hacer una operación riesgosa; fija convenciones, backups y prohibiciones de entrega.
---

# Git y entrega

## Ramas observadas
- `main`: rama base y destino de los PR.
- `integracion/front-propio`: rama de integración actual.
- `feature/auth`, `feature/catalog`: ramas de features.
- `backup-*`: ramas locales de respaldo. No las borres sin OK.

Para una feature nueva, creá una rama descriptiva desde la rama de integración o desde `main` actualizado, por ejemplo `feature/pulido-entrega` o `fix/checkout-stock`. No trabajes directo sobre `main`.

## Commits convencionales
Formato: `tipo(alcance): descripción en minúsculas`, sin punto final.
Tipos usados en el repo: `feat`, `fix`, `chore`, `docs`, `test`, `refactor`, `build`.
Ejemplos reales:
- `feat(pedidos): mostrar items y disenos en el detalle`
- `fix(payments): validar firma del webhook e ignorar notificaciones repetidas`
- `docs: actualizar estado del proyecto y decisiones de diseno`
- `chore(backend): eliminar el modulo cart sin uso`

Un commit por grupo lógico. No mezcles cambios funcionales con documentación o limpieza.

## Backups antes de operaciones riesgosas
Antes de rebase, merge grande, limpieza de ramas o cambios de migraciones:
```powershell
git status
git branch backup-<fecha>-<motivo>
```
Si hay cambios sin commitear, commitealos o guardalos antes. No uses `git stash` como único respaldo de trabajo importante.

## Reglas absolutas
- **No hacer `git push` sin mi OK explícito.**
- **No hacer `git push --force` ni `--force-with-lease`.**
- **No hacer `git reset --hard`.**
- **No borrar ramas sin listarlas y esperar mi OK.**
- **No ejecutar `npx prisma migrate reset` ni borrar la base/volumen sin listar qué se pierde y esperar mi OK.**
- No reescribir historia ya pusheada.
- No commitear `.env`, credenciales, tokens ni archivos de `backend/uploads/`.
- No usar `git add .` a ciegas: revisá `git status` y `git diff`.

## Checklist antes de un PR
1. `git fetch origin`
2. `git status` limpio y sin archivos inesperados.
3. `git rev-list --count HEAD..origin/main` debe dar `0` (tu rama incluye lo último de `main`). Si no, actualizá con merge, no con rebase destructivo.
4. `git log --oneline origin/main..HEAD` y `git diff --stat origin/main...HEAD` para revisar el alcance.
5. Backend, desde `backend/`: `npm run build`, `npm test`, `npm run lint`.
6. Frontend, desde `frontend/`: `npm test`, `npm run lint`, `npm run build`. Detené el dev server antes del build.
7. Revisar que no haya secretos ni `.env` trackeados: `git ls-files | Select-String '\.env'` (solo debe aparecer `.env.example`).
8. Confirmar que no se subieron `node_modules`, `.next`, `dist`, `coverage`, `tsconfig.tsbuildinfo` ni `backend/uploads`.
9. Abrir el PR hacia `main` con resumen, pruebas reales y pendientes. **Merge commit, no squash.**
10. No mergear ni pushear sin OK.

## Estado de entrega
Al 11/11/2026: rama `integracion/front-propio` pusheada, PR #7 abierto hacia `main`, sin conflictos y sin merge. No hay `gh` instalado; los PR se gestionan desde la web de GitHub o su API. Esta fase de skills no se pushea.
