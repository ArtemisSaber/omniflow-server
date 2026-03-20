import globals from "globals";
import tseslint from "@typescript-eslint/parser";
import plugin from "@typescript-eslint/eslint-plugin";

export default [
  {
    ignores: ["node_modules/**", "dist/**", "**/*.test.ts", "**/*.test.utils.ts", "**/*.d.ts", "src/index.d.ts", "src/**/*.d.ts"]
  },
  {
    files: ["**/*.ts"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "module",
      globals: {
        ...globals.node
      },
      parser: tseslint,
      parserOptions: {
        project: "./tsconfig.json"
      }
    },
    plugins: {
      "@typescript-eslint": plugin
    },
    rules: {
      // ES6+ recommended
      "eqeqeq": "error",
      "curly": "error",
      "no-unused-vars": "off",

      // TypeScript ESLint
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/explicit-function-return-type": "off",
      "@typescript-eslint/explicit-module-boundary-types": "off",
      "@typescript-eslint/no-explicit-any": "error",
      "no-console": "off"
    }
  }
];
