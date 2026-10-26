# Configuración manual

Lo que el repo no puede dejar configurado solo: herramientas que se instalan en cada equipo,
ajustes de git locales y la configuración del repo en GitHub. Cada punto dice por qué hace falta y
cómo comprobarlo.

`/check-setup` en Claude Code (o `node .claude/skills/check-setup/scripts/check-setup.mjs`)
comprueba todo lo que se puede sin cambiar nada. A GitHub solo le hace peticiones GET y nunca muestra
tokens. Lo que no puede comprobar (`gh` sin sesión, sin permisos de admin) lo marca "no verificable",
y lo que GitHub no ofrece en tu plan o visibilidad, "no aplica".

## Node, pnpm y Playwright

**Por qué.** `package.json` fija pnpm en `packageManager` y Node en `engines`; con otra versión de
pnpm el lockfile cambia.

```bash
corepack enable                        # usa la versión de pnpm de packageManager
pnpm install
pnpm exec playwright install chromium  # navegador de los E2E
```

**Cómo comprobarlo.** `node --version` y `pnpm --version` (lo hace `/check-setup`). Playwright no
se comprueba: si falta, `pnpm e2e` lo dice.

## Escáner de secretos (gitleaks)

**Por qué.** El hook de pre-commit y el job `secrets` de CI usan gitleaks (por qué este escáner:
`docs/claude-code.md`, "gitleaks"). Sin él instalado, el pre-commit cancela el commit.

Versión fijada: **8.30.1**, la misma de `GITLEAKS_VERSION` en `.github/workflows/ci.yml`.

- **Windows:** `winget install --id Gitleaks.Gitleaks --version 8.30.1 -e`. Abre una terminal nueva
  para que el `PATH` lo incluya.
- **macOS:** `brew install gitleaks`. Homebrew instala la última versión y no tiene fórmulas por
  versión: si `gitleaks version` no da la fijada, usa el binario de la release (abajo, con
  `os=darwin`).
- **Linux, o macOS sin brew:** binario de la release, comprobando el checksum. `os` es `linux` o
  `darwin`; `arch`, `x64` o `arm64`:

  ```bash
  v=8.30.1; os=linux; arch=x64; f="gitleaks_${v}_${os}_${arch}.tar.gz"
  base="https://github.com/gitleaks/gitleaks/releases/download/v$v"
  curl -sSfLO "$base/$f"
  # En macOS no hay sha256sum: cambia `sha256sum -c -` por `shasum -a 256 -c -`
  curl -sSfL "$base/gitleaks_${v}_checksums.txt" | grep " $f\$" | sha256sum -c -
  tar -xzf "$f" gitleaks && sudo install gitleaks /usr/local/bin/
  ```

Al clonar, un escaneo del historial completo: `gitleaks git --redact .` (sale con 1 si encuentra
algo). Si aparece un secreto real, hay que revocarlo: borrarlo del código no basta.

**Subir de versión:** `GITLEAKS_VERSION` y `GITLEAKS_SHA256` en `ci.yml` (el SHA-256 de
`linux_x64.tar.gz` en el `checksums.txt` de la release) y la versión de esta sección, en el mismo
commit.

**Cómo comprobarlo.** `gitleaks version` da la versión fijada.

## Hooks de git

**Por qué.** Los hooks de git no se activan al clonar: git solo ejecuta los de `.git/hooks`, que no
se versiona. Este repo los guarda en `.githooks/` y hay que apuntar git ahí una vez por clon. Claude
no puede hacerlo por ti: `bash-guard` deniega cualquier cambio de `core.hooksPath`.

```bash
git config core.hooksPath .githooks
```

Sustituye a `.git/hooks`: si tenías hooks propios ahí, muévelos a `.githooks/` o se dejarán de
ejecutar.

**Cómo comprobarlo.** `git config --get core.hooksPath` devuelve `.githooks`.

## Ficheros ignorados

**Por qué.** `.gitignore` deja fuera los `.env`, las claves y certificados (`*.pem`, `*.key`,
`*.p12`, `*.pfx`) y `.claude/settings.local.json` (tus permisos aprobados en local). Si reutilizas
esta base en otro repo, copia esas líneas; el proceso completo está en
[`docs/reutilizar.md`](./reutilizar.md).

`.npmrc` no se ignora a propósito: con pnpm, el del proyecto es configuración legítima y
versionable. El token de un registro privado va en tu `~/.npmrc` o en una variable
(`//registry.npmjs.org/:_authToken=${NPM_TOKEN}`), nunca en el del repo; si se cuela, gitleaks lo
detecta.

**Cómo comprobarlo.** `git check-ignore -v cert.pem .claude/settings.local.json` responde con la
línea de `.gitignore` que los ignora. `/check-setup` solo cuenta el `.gitignore` del repo, no tu
ignore global.

## Credenciales fuera del repo

**Ya viene configurado.** `.claude/settings.json` deniega a Claude leer las credenciales de tu
carpeta personal, con rutas `~/` que Claude Code resuelve a tu carpeta personal también desde la
configuración del proyecto: `~/.ssh/**`, `~/.aws/**`, `~/.npmrc`, `~/.git-credentials` y la
configuración de GitHub CLI (`~/.config/gh/**`; en Windows, `~/AppData/Roaming/GitHub CLI/**`).
Viajan con el repo y protegen a cualquiera que trabaje en él, sin pasos manuales.

**Opcional: protegerte también en otros proyectos.** Esas reglas solo actúan en sesiones de este
repo. Para tenerlas en cualquier proyecto, cópialas a `~/.claude/settings.json`, que aplica a
todas tus sesiones, y añade cualquier otra credencial que tengas (`~/.docker/config.json`,
`~/.kube/**`…):

```json
{
  "permissions": {
    "deny": [
      "Read(~/.ssh/**)",
      "Read(~/.aws/**)",
      "Read(~/.config/gh/**)",
      "Read(~/AppData/Roaming/GitHub CLI/**)",
      "Read(~/.npmrc)",
      "Read(~/.git-credentials)"
    ]
  }
}
```

En los dos ficheros, `~/` es tu carpeta personal. Una `/` inicial no: en el del proyecto apunta al
directorio donde arranca la sesión, y en el personal, a `~/.claude/` (`docs/claude-code.md`,
"Cómo se escriben").

Estas reglas no frenan un comando que lea sin nombrar el fichero ni un script (`docs/claude-code.md`,
"Hasta dónde llegan"). Para eso, el [sandbox](https://code.claude.com/docs/en/sandboxing) de Claude Code (opcional): con él activado,
`permissions.blockReadsOutsideWorkingDirectories: true` impide a los comandos leer fuera de los
directorios de trabajo.

**Cómo comprobarlo.** En una sesión de este repo, `/permissions` lista las reglas de deny. No lo
mira `/check-setup`: están versionadas, y cambiarlas pide confirmación (lista `ask`).

## Skills de terceros

**Por qué.** Las skills de terceros (FSD, Vercel) no se versionan: están en `skills-lock.json`.
Restaurarlas rellena `.agents/skills/`, pero Claude Code las lee de `.claude/skills/`, así que hay
que recrear los symlinks (`docs/claude-code.md`, "Skills").

```bash
pnpm dlx skills install
```

Después, los symlinks. En macOS o Linux:

```bash
for s in $(node -p "Object.keys(require('./skills-lock.json').skills).join(' ')"); do
  ln -s "../../.agents/skills/$s" ".claude/skills/$s"
done
```

En Windows, desde PowerShell con el modo de desarrollador activado (Configuración → Sistema → Para
programadores) o como administrador. El `ln -s` de Git Bash copia la carpeta en vez de enlazarla:

```powershell
(Get-Content skills-lock.json | ConvertFrom-Json).skills.PSObject.Properties.Name | ForEach-Object {
  New-Item -ItemType SymbolicLink -Path ".claude\skills\$_" -Target (Resolve-Path ".agents\skills\$_")
}
```

**Cómo comprobarlo.** Cada skill de `skills-lock.json` tiene `.claude/skills/<nombre>/SKILL.md`.

## Secret scanning y push protection

**Por qué.** GitHub detecta secretos en lo que se sube y, con push protection, rechaza el push. Es
una segunda red, en el servidor, para quien no tenga el hook de git activado.

**Disponibilidad.** Gratis en repos públicos. En privados, solo en repos de organización con GitHub
Secret Protection (plan Team o Enterprise). **En un repo privado de una cuenta personal no
existe**: ahí el pre-commit y el job `secrets` de CI son la única protección, y `/check-setup` lo
marca "no aplica".

**Dónde.** Settings → Advanced Security (o "Code security") → Secret Protection: activar "Secret
scanning" y "Push protection".

**Cómo comprobarlo.** `/check-setup` lee `security_and_analysis` del repo, que GitHub solo enseña a
los admins: sin permisos de admin sale "no verificable".

## Token de GitHub Actions

**Por qué.** El token que reciben los jobs de CI solo necesita leer el repo. `ci.yml` ya lo fija con
`permissions: contents: read`; el ajuste del repo es la red para cualquier otro workflow que se
añada sin ese bloque.

**Dónde.** Settings → Actions → General → Workflow permissions: "Read repository contents and
packages permissions", y sin marcar "Allow GitHub Actions to create and approve pull requests".

**Cómo comprobarlo.** `/check-setup` mira los dos ajustes (necesita permisos de admin; si no,
"no verificable").

## Protección de main (rulesets)

**Por qué.** `bash-guard` impide que Claude haga force push a `main` o la borre, pero solo en local
y solo a Claude. Un ruleset lo impide en el servidor, a cualquiera.

**Disponibilidad.** Gratis en repos públicos. En privados requiere GitHub Pro, Team o Enterprise
Cloud: en un repo privado de una cuenta Free, GitHub responde "Upgrade to GitHub Pro or make this
repository public" y `/check-setup` lo marca "no aplica". Las branch protection rules clásicas
tienen la misma limitación.

**Dónde.** Settings → Rules → Rulesets → New branch ruleset, con destino la rama por defecto:
"Restrict deletions" y "Block force pushes" (lo que comprueba `/check-setup`), con la lista de
excepciones (bypass) vacía: si no, quien esté en ella, como el admin, puede seguir haciendo force
push. Recomendado además "Require status checks to pass" con los jobs de CI (`quality`, `secrets`,
`e2e`).

**Cómo comprobarlo.** `/check-setup` lee las reglas que aplican a `main` y las excepciones de su
ruleset, que GitHub solo enseña a quien puede editarlo: si no, "no verificable".

## Claude Code

**Por qué.** Los hooks y permisos de `.claude/settings.json` solo se cargan si aceptas la confianza
del proyecto al abrirlo por primera vez.

**Cómo comprobarlo.** En una sesión, `/hooks` lista `bash-guard`, `post-edit` y `stop-gate`, y
`/check-setup` y `/verify` aparecen al escribir `/`.
