import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import {
  calculusExpressions,
  calculusFields,
  createCalculusConfig,
  serializeCalculusConfig,
  updateCalculusField,
  validateCalculusConfig,
  type CalculusGraphConfig,
  type RiemannMethodOption,
} from "./CalculoIntegral.js";

export interface SumasRiemannConfig {
  f: string;
  g: string;
  a: string;
  b: string;
  partitions: string;
  riemannMethod: RiemannMethodOption;
  color: string;
  showInfo?: boolean;
}

function riemannConfig(config: SumasRiemannConfig): CalculusGraphConfig {
  return { ...createCalculusConfig("riemann"), ...config, mode: "riemann" };
}

/** Dedicated entry to Riemann approximations (midpoint, left, right), sharing the canonical engine. */
export class SumasRiemannModule extends BaseGraphModule<SumasRiemannConfig> {
  readonly id = "riemann";
  readonly label = "Sumas de Riemann";
  readonly iconKind = "riemann" as const;
  override readonly showsDomainPiHelp = true;

  defaultConfig(): SumasRiemannConfig {
    const { f, g, a, b, partitions, riemannMethod, color, showInfo } =
      createCalculusConfig("riemann");
    return { f, g, a, b, partitions, riemannMethod, color, showInfo };
  }
  override extractExpressions(config: SumasRiemannConfig): string[] {
    return calculusExpressions(riemannConfig(config));
  }
  override updateField(
    config: SumasRiemannConfig,
    key: string,
    value: string,
  ): SumasRiemannConfig {
    const { f, g, a, b, partitions, riemannMethod, color, showInfo } =
      updateCalculusField(riemannConfig(config), key, value);
    return { f, g, a, b, partitions, riemannMethod, color, showInfo };
  }
  validateError(config: SumasRiemannConfig): string | null {
    return validateCalculusConfig(riemannConfig(config));
  }
  protected serializeBody(config: SumasRiemannConfig): string {
    return serializeCalculusConfig(riemannConfig(config));
  }
  getFields(
    config: SumasRiemannConfig = this.defaultConfig(),
  ): readonly GraphFieldSpec[] {
    return calculusFields(riemannConfig(config), false);
  }
}

export const sumasRiemannModule = new SumasRiemannModule();
