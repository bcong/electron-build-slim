export type Platform = "win" | "linux" | "mac";
export type Arch = "x64" | "ia32" | "arm64" | "armv7l" | "universal";
export type Targets = Partial<Record<Platform, Arch[] | string[]>>;

export type PruneOptions = {
    /** Architectures per target platform. Default: this machine. */
    targets?: Targets;
    /** Project folder. Default: the current directory. */
    root?: string;
    /** Where the app code lives. Default: out/main + out/preload, else the whole project minus node_modules. */
    entries?: string[];
    /** Root dependencies to always ship, e.g. modules required through a computed name. */
    keep?: string[];
    /** Extra packages to never ship, on top of the built-in list. */
    neverShip?: string[];
};

export type AnalyzeResult = {
    /** Folders scanned for app code. */
    entryDirs: string[];
    /** Root dependencies the app code uses (plus `keep`). */
    entries: string[];
    /** Root dependencies that kept packages require without declaring them. */
    undeclared: string[];
    /** Package names that are shipped. */
    keep: string[];
    /** Package names that are left out. */
    drop: string[];
    /** Source-only folders (relative to node_modules) that are left out. */
    sourceOnly: string[];
    /** prebuilds folders (relative to node_modules) no target of this build needs. */
    prebuilds: string[];
    /** Exclusion patterns to append to electron-builder `files`. */
    files: string[];
};

/** Works out which node_modules the app loads and which can be left out. */
export function analyze(options?: PruneOptions): AnalyzeResult;

/** Exclusion patterns to append to electron-builder `files`. Targets are read from the electron-builder CLI arguments. */
export function pruneFiles(options?: PruneOptions): string[];

/** `ignore` regexes for @electron/packager (electron-forge `packagerConfig`). Append them to your existing `ignore` array. */
export function packagerIgnore(options?: PruneOptions): RegExp[];

/** Package names a regular electron-builder build ships: root dependencies and their children, without peers. */
export function productionPackages(root?: string): Set<string>;

/** Target platforms and architectures read from electron-builder CLI arguments. Default: this machine. */
export function targetsFromArgv(argv: string[]): Record<string, string[]>;

export function hostPlatform(): Platform | undefined;
export function hostArch(): string;

export const NODE_PLATFORM: Readonly<Record<Platform, "win32" | "linux" | "darwin">>;

/** Files inside packages that are never used at runtime. */
export const JUNK: Readonly<{
    dirs: string[];
    extensions: string[];
    names: string[];
    buildIntermediates: string[];
}>;
