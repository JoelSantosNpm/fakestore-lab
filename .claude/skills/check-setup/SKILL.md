---
name: check-setup
description: Comprueba, sin cambiar nada, la configuración manual que pide docs/setup.md y no vive en el repo — gitleaks y hooks de git, .gitignore de secretos, reglas personales de Claude Code, skills de terceros, y en GitHub secret scanning, token de Actions y protección de main. Úsala al clonar el repo o preparar un equipo nuevo, cuando un commit falle porque falta gitleaks, o cuando el usuario pregunte si su entorno está bien configurado. No sustituye a /verify.
allowed-tools: Bash(node .claude/skills/check-setup/scripts/check-setup.mjs) Read
---

# Check setup

```bash
node .claude/skills/check-setup/scripts/check-setup.mjs
```

Sale con 1 si algún punto está en `falla`. Cada punto que no está en `ok` remite a su sección de
`docs/setup.md`.

## Reglas

- **Solo lectura.** No arregles nada de lo que salga: cada corrección es configuración del usuario
  (instalar gitleaks, `core.hooksPath`, sus ajustes personales, GitHub). Dale el comando de
  `docs/setup.md` para que lo ejecute él (con `! <comando>` lo ve en la conversación).
- **Nada de secretos en pantalla.** No ejecutes `gh auth status`, `gh auth token`, ni leas o
  muestres `~/.claude/settings.json`, `~/.npmrc` o similares para "ampliar" el informe.
- **GitHub, solo GET.** Si necesitas más detalle de GitHub, `gh api --method GET <ruta>`; nunca
  `-X`/`--method` con otro verbo, `-f`, `-F` ni `--input`.
- `no verificable` no es un fallo: falta sesión en `gh` o permisos de admin. `no aplica` es que
  GitHub no ofrece esa función en el plan o la visibilidad del repo.

## Informe

```
Setup: OK | FALLA (n)
- <punto> — <estado y detalle>: <qué hacer, con la sección de docs/setup.md>
No verificable: <puntos y por qué> | nada
No aplica: <puntos> | nada
```
