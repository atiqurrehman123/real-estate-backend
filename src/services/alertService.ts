import { Alert, IAlert } from '../models/Alert';
import { Property } from '../models/Property';
import { User } from '../models/User';
import { propertyQuerySchema } from '../schemas/property.schema';
import { buildPropertyFilter } from '../utils/propertyFilter';
import { env } from '../config/env';
import { sendAlertDigestEmail, AlertMatch } from './emailService';

const MAX_LISTINGS_PER_EMAIL = 6;

/** Turns a serialized search ("purpose=rent&beds=1,2") into a Mongo filter. */
function filterFromQuery(query: string) {
  const params = Object.fromEntries(new URLSearchParams(query));
  const parsed = propertyQuerySchema.parse(params);
  return buildPropertyFilter(parsed, { status: 'active' });
}

/**
 * Finds active listings matching one alert that were created after its
 * watermark, emails the owner a digest, and advances the watermark. Returns the
 * number of new matches found (0 if none / nothing sent). Best-effort: a single
 * bad alert never throws into the scheduler.
 */
export async function processAlert(alert: IAlert): Promise<number> {
  try {
    const user = await User.findById(alert.user).select('email name').lean();
    if (!user?.email) return 0;

    const filter = filterFromQuery(alert.query);
    filter.createdAt = { $gt: alert.lastSentAt };

    const docs = await Property.find(filter)
      .sort({ createdAt: -1 })
      .limit(MAX_LISTINGS_PER_EMAIL)
      .lean();

    if (docs.length === 0) return 0;

    const matches: AlertMatch[] = docs.map((p) => ({
      title: p.title,
      slug: p.slug,
      price: p.price,
      priceFrequency: p.priceFrequency,
      beds: p.beds,
      baths: p.baths,
      areaSqft: p.areaSqft,
      image: p.images?.[0],
      city: p.location.city,
      community: p.location.community,
    }));

    const searchUrl = `${env.clientUrl}/search${alert.query ? `?${alert.query}` : ''}`;
    await sendAlertDigestEmail(user.email, alert.name, searchUrl, matches);

    // Advance the watermark only after a successful send attempt.
    await Alert.updateOne({ _id: alert._id }, { lastSentAt: new Date() });
    return docs.length;
  } catch (err) {
    console.error(
      `🔔 Alert ${alert._id} processing failed:`,
      (err as Error).message
    );
    return 0;
  }
}

/**
 * Processes every alert of the given frequency. Called by the scheduler
 * (instant ~ every 15 min, daily, weekly).
 */
export async function processAlertsByFrequency(
  frequency: IAlert['frequency']
): Promise<{ alerts: number; emailed: number }> {
  const alerts = await Alert.find({ frequency });
  let emailed = 0;
  for (const alert of alerts) {
    const sent = await processAlert(alert);
    if (sent > 0) emailed += 1;
  }
  if (alerts.length) {
    console.log(
      `🔔 [${frequency}] processed ${alerts.length} alert(s), emailed ${emailed}.`
    );
  }
  return { alerts: alerts.length, emailed };
}
