import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import {
  calculusExpressions,
  calculusFields,
  createCalculusConfig,
  serializeCalculusConfig,
  updateCalculusField,
  validateCalculusConfig,
  type CalculusGraphConfig,
} from "./CalculoIntegral.js";

export type AreasIntegralesConfig = CalculusGraphConfig;

/** All integral modes participate in the same insertion lifecycle as the other graphs. */
export class AreasIntegralesModule extends BaseGraphModule<AreasIntegralesConfig> {
  readonly id = "calculus";
  readonly label = "Áreas e integrales";
  readonly iconKind = "calculus" as const;
  override readonly showsDomainPiHelp = true;

  defaultConfig(): AreasIntegralesConfig {
    return createCalculusConfig();
  }
  override extractExpressions(config: AreasIntegralesConfig): string[] {
    return calculusExpressions(config);
  }
  override updateField(
    config: AreasIntegralesConfig,
    key: string,
    value: string,
  ): AreasIntegralesConfig {
    return updateCalculusField(config, key, value);
  }
  validateError(config: AreasIntegralesConfig): string | null {
    return validateCalculusConfig(config);
  }
  protected serializeBody(config: AreasIntegralesConfig): string {
    return serializeCalculusConfig(config);
  }
  getFields(
    config: AreasIntegralesConfig = this.defaultConfig(),
  ): readonly GraphFieldSpec[] {
    return calculusFields(config, true);
  }
}

export const areasIntegralesModule = new AreasIntegralesModule();
