import { Activity, Team, User, Workout } from '../models/index.js';
import mongoose from 'mongoose';

export class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && /^[a-f\d]{24}$/i.test(value);
}

function requireObjectId(value: unknown, field: string) {
  if (!isObjectId(value)) throw new HttpError(`${field} must be a valid ID`, 400);
  return new mongoose.Types.ObjectId(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(_input: unknown) {
  if (!isRecord(_input)) throw new HttpError('Activity input is required', 400);

  const userId = requireObjectId(_input.userId, 'userId');
  const teamId = requireObjectId(_input.teamId, 'teamId');
  const type = typeof _input.type === 'string' ? _input.type.trim() : '';
  const minutes = typeof _input.minutes === 'number' ? _input.minutes : Number(_input.minutes);

  if (!type) throw new HttpError('type is required', 400);
  if (!Number.isFinite(minutes) || minutes < 1) throw new HttpError('minutes must be a positive number', 400);

  const [user, team] = await Promise.all([
    User.findById(userId).lean(),
    Team.findById(teamId).lean(),
  ]);
  if (!user) throw new HttpError('User not found', 404);
  if (!team) throw new HttpError('Team not found', 404);

  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(_input: unknown) {
  if (!isRecord(_input)) throw new HttpError('Team input is required', 400);
  const name = typeof _input.name === 'string' ? _input.name.trim() : '';
  const mascot = typeof _input.mascot === 'string' ? _input.mascot.trim() : '';
  if (!name) throw new HttpError('name is required', 400);
  if (!mascot) throw new HttpError('mascot is required', 400);

  const submittedMembers = Array.isArray(_input.members) ? _input.members : [];
  const memberIds = submittedMembers.map((memberId) => requireObjectId(memberId, 'member ID'));
  if (memberIds.length > 0) {
    const memberCount = await User.countDocuments({ _id: { $in: memberIds } });
    if (memberCount !== memberIds.length) throw new HttpError('One or more team members were not found', 404);
  }

  const team = await Team.create({ name, mascot, members: memberIds });
  return team.toObject();
}

export async function getLeaderboard() {
  const [teams, activities] = await Promise.all([
    Team.find().lean(),
    Activity.find().lean(),
  ]);
  const totals = new Map<string, number>();
  for (const activity of activities) {
    const teamId = activity.team.toString();
    totals.set(teamId, (totals.get(teamId) ?? 0) + activity.points);
  }
  return teams
    .map((team) => ({
      teamName: team.name,
      totalPoints: totals.get(team._id.toString()) ?? 0,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(_userEmail: string) {
  let email: string;
  try {
    email = decodeURIComponent(_userEmail).trim().toLowerCase();
  } catch {
    throw new HttpError('Invalid email', 400);
  }
  const user = await User.findOne({ email }).lean();
  if (!user) throw new HttpError('User not found', 404);

  const recentActivity = await Activity.findOne({ user: user._id }).sort({ occurredAt: -1 }).lean();
  const activityType = recentActivity?.type?.toLowerCase();
  const focusByType: Record<string, string> = {
    run: 'endurance',
    walk: 'endurance',
    cycle: 'endurance',
    strength: 'strength',
  };
  const focus = (activityType && focusByType[activityType]) || user.fitnessGoal.toLowerCase();
  const workouts = await Workout.find({ focus }).lean();
  return workouts.map((workout) => ({
    ...workout,
    reason: activityType
      ? `Recent ${activityType} activity suggests a ${focus} workout.`
      : `This matches your ${user.fitnessGoal} fitness goal.`,
  }));
}

export { User };
