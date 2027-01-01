import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import {
  IsString,
  Length,
  Matches,
  Min,
  IsOptional,
  IsInt,
  IsIn,
} from "class-validator";
import { Position, collection, engine, model, revision } from "./evidence";
export class Login {
  @IsIn(["curator", "examiner", "historian"]) name!: string;
  @IsString() @Length(8, 120) password!: string;
}
export class Command {
  @Matches(/^[A-Za-z0-9_-]{1,80}$/) key!: string;
  @IsInt() @Min(0) version!: number;
  @IsIn(["open", "authorise", "record", "revise", "submit", "publish"])
  action!: string;
  @IsOptional() @IsString() test?: string;
  @IsOptional() @IsIn(["yes", "no", "blank"]) answer?: string;
  @IsOptional() @IsString() reason?: string;
}
export type State = Position & {
  catalogue: typeof collection;
  model: typeof model;
  phase: string;
  version: number;
  pending: string;
};
export function opening(catalogue = collection, m = model): State {
  return {
    phase: "Sealed",
    version: 0,
    pending: "",
    catalogue,
    model: m,
    budget: catalogue.budget,
    readings: [],
  };
}
export function decide(before: State, c: Command, actor: string) {
  if (
    !["open", "authorise", "record", "revise", "submit", "publish"].includes(
      c.action,
    ) ||
    (["record", "revise"].includes(c.action) &&
      !["yes", "no", "blank"].includes(c.answer || ""))
  )
    throw new BadRequestException();
  const required: string[] =
    (
      {
        record: ["test", "answer"],
        authorise: ["test"],
        revise: ["test", "answer", "reason"],
      } as Record<string, string[]>
    )[c.action] || [];
  if (
    Object.entries(c).some(
      ([k, v]) =>
        v !== undefined &&
        !["version", "key", "action", ...required].includes(k),
    ) ||
    required.some((k) => !(c as any)[k]?.trim())
  )
    throw new BadRequestException("Wrong fields for action");
  const role =
    c.action === "record" || c.action === "revise"
      ? "examiner"
      : c.action === "publish"
        ? "historian"
        : "curator";
  if (actor !== role) throw new ForbiddenException();
  if (c.version !== before.version)
    throw new ConflictException("Version conflict");
  const s = structuredClone(before);
  if (s.phase === "Sealed" && c.action === "open") s.phase = "Study";
  else if (s.phase === "Study" && c.action === "authorise") {
    const api = engine(s.catalogue, s.model);
    if (!api.analyse(s.readings).total)
      throw new ConflictException("Review contradictory readings first");
    const t = api.remaining(s).find((t) => t.id === c.test);
    if (!t) throw new ConflictException("Inspection unavailable");
    s.pending = t.id;
    s.budget -= t.cost;
    s.phase = "Pending";
  } else if (s.phase === "Pending" && c.action === "record") {
    if (c.answer === "blank" && s.readings.some((r) => r.answer === "blank"))
      throw new ConflictException("Blank already used");
    if (!c.answer || c.test !== s.pending)
      throw new BadRequestException("Check pending inspection");
    s.readings.push({ test: s.pending, answer: c.answer, revision: 1 });
    s.pending = "";
    s.phase = "Study";
  } else if (s.phase === "Study" && c.action === "revise") {
    const r = s.readings.find((x) => x.test === c.test);
    if (
      !r ||
      r.answer === "blank" ||
      c.answer === "blank" ||
      c.answer === r.answer ||
      !c.answer ||
      !c.reason?.trim()
    )
      throw new BadRequestException("Reading and reason required");
    r.answer = c.answer;
    r.revision++;
  } else if (c.action === "submit" && s.phase === "Study") s.phase = "Review";
  else if (c.action === "publish" && s.phase === "Review")
    s.phase = "Published";
  else throw new ConflictException("Action unavailable");
  s.version++;
  return s;
}
export function view(s: State, id = "") {
  const api = engine(s.catalogue, s.model),
    finding = api.analyse(s.readings);
  const used = s.catalogue.tests
    .filter(
      (t) => s.pending === t.id || s.readings.some((r) => r.test === t.id),
    )
    .flatMap((t) => t.patches);
  return {
    ...s,
    id,
    collectionRevision: revision(s.catalogue),
    modelRevision: s.model.version + "-" + revision(s.model),
    patches: [...new Set(s.catalogue.tests.flatMap((t) => t.patches))].filter(
      (p) => !used.includes(p),
    ),
    available:
      s.phase === "Study" && finding.total
        ? api.remaining(s).map((t) => t.id)
        : [],
    finding,
  };
}
