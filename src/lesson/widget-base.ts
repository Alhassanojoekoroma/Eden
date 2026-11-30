import type { ReactElement } from "react";
import type { z } from "zod";
import type { Grade } from "./contracts";

export type SceneTarget = {
  id: string;
  kind: string;
  label: string;
  value?: string | number | boolean;
};

export type WidgetRenderProps<P, S> = {
  params: P;
  state: S;
  disabled: boolean;
  onChange: (state: S) => void;
};

export interface WidgetBase<P, S> {
  type: string;
  paramsSchema: z.ZodType<P>;
  initialState(params: P): S;
  targets(params: P, state: S): SceneTarget[];
  grade(params: P, state: S): Grade;
  describe(params: P, state: S): string;
  render(props: WidgetRenderProps<P, S>): ReactElement;
}
