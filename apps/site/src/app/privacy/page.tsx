import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "গোপনীয়তা নীতি — দৈনিক সংবাদ",
  description:
    "দৈনিক সংবাদের গোপনীয়তা নীতি — আমরা কোন তথ্য সংগ্রহ করি, কীভাবে ব্যবহার করি, এবং আপনার অধিকার কী।",
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <main className="legal-page">
      <article className="legal-content">
        <h1>গোপনীয়তা নীতি</h1>
        <p className="legal-updated">সর্বশেষ হালনাগাদ: ০১ জুলাই, ২০২৬</p>

        <section>
          <h2>১. আমরা কে</h2>
          <p>
            এই ওয়েবসাইটটি <strong>দৈনিক সংবাদ</strong> পরিচালনা করে। গোপনীয়তা
            সংক্রান্ত যেকোনো প্রশ্নের জন্য যোগাযোগ করুন:{" "}
            <a href="mailto:privacy@dainiksonbad.example">
              privacy@dainiksonbad.example
            </a>
          </p>
        </section>

        <section>
          <h2>২. আমরা কোন তথ্য সংগ্রহ করি</h2>
          <ul>
            <li>মন্তব্য করলে — প্রদর্শন নাম ও মন্তব্যের বিষয়বস্তু</li>
            <li>আইপি ঠিকানা (হ্যাশ করা, বেনামী)</li>
            <li>ব্রাউজার ও ডিভাইসের ধরন</li>
            <li>পেজভিউ ও রেফারার URL</li>
          </ul>
        </section>

        <section>
          <h2>৩. আমরা তথ্য কীভাবে ব্যবহার করি</h2>
          <ul>
            <li>সাইট পরিচালনা ও উন্নত করতে</li>
            <li>স্প্যাম ও অপব্যবহার প্রতিরোধে</li>
            <li>আইনি বাধ্যবাধকতা পূরণে</li>
          </ul>
        </section>

        <section>
          <h2>৪. আপনার অধিকার</h2>
          <p>
            আপনার তথ্য জানতে, সংশোধন করতে বা মুছে ফেলার অনুরোধ পাঠান:{" "}
            <a href="mailto:privacy@dainiksonbad.example">
              privacy@dainiksonbad.example
            </a>
            । আমরা ৩০ দিনের মধ্যে উত্তর দিই।
          </p>
        </section>
      </article>
    </main>
  );
}
