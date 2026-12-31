"""Only run on an isolated local DB with schema.sql and migration applied."""

import os, uuid, threading, concurrent.futures as futures, unittest
from datetime import date, timedelta
import psycopg2
from psycopg2.extras import Json

dsn = os.getenv("TEST_DATABASE_URL")


@unittest.skipUnless(dsn, "requires a disposable migrated DB")
class Calendar(unittest.TestCase):
    def setUp(self):
        self.conn = psycopg2.connect(dsn)
        self.conn.autocommit = True
        self.q = self.conn.cursor()
        self.t = self.one(
            "insert into tenants(name,slug,booking_enabled,wa_enabled,booking_days) values('Fixture',%s,true,true,'{1,2,3,4,5,6,7}') returning id",
            str(uuid.uuid4()),
        )
        self.q.execute(
            "insert into message_permissions(tenant_id,phone,allowed,evidence) values (%s,'919000000001',true,'TEST')",
            (self.t,),
        )
        self.slots = [
            self.one(
                "select slot from reception_slots(%s,%s) offset %s limit 1",
                self.t,
                date.today() + timedelta(days=5),
                i,
            ).isoformat()
            for i in range(3)
        ]
        self.data = dict(
            datetime=self.slots[0],
            phone="919000000001",
            name="Test",
            request_key="test",
            status="confirmed",
        )

    def tearDown(self):
        self.q.execute("delete from tenants where id=%s", (self.t,))
        self.conn.close()

    def one(self, sql, *args):
        self.q.execute(sql, args)
        return self.q.fetchone()[0]

    def write(self, **kw):
        return self.one("select reception_write(%s,%s)", self.t, Json(kw or self.data))

    def test_replay(self):
        a = self.write()
        self.assertEqual(self.write()["id"], a["id"])
        self.assertEqual(
            self.one("select count(*) from reception_jobs where tenant_id=%s", self.t),
            3,
        )
        with self.assertRaises(psycopg2.Error):
            self.write(**{**self.data, "datetime": self.slots[1]})

    def test_rollback(self):
        # Fail after the appointment and desk alert inserts, before notification commit.
        self.q.execute(
            "alter table reception_jobs add constraint force_failure check(kind<>'reminder') not valid"
        )
        try:
            with self.assertRaises(psycopg2.errors.CheckViolation):
                self.write()
            for table in ["appointments", "events", "reception_jobs", "contacts"]:
                self.assertEqual(
                    self.one(
                        "select count(*) from " + table + " where tenant_id=%s", self.t
                    ),
                    0,
                )
        finally:
            self.q.execute("alter table reception_jobs drop constraint force_failure")

    def test_move_and_cancel(self):
        a = self.write()
        b = self.write(id=a["id"], version=1, datetime=self.slots[1])
        self.assertEqual(b["version"], 2)
        with self.assertRaises(psycopg2.Error):
            self.write(id=a["id"], version=1, status="cancelled")
        self.write(id=a["id"], version=2, status="cancelled")
        self.assertEqual(
            self.one(
                "select array_agg(kind) from reception_jobs where status='queued' and tenant_id=%s",
                self.t,
            ),
            ["cancelled"],
        )

    def test_parallel(self):
        barrier = threading.Barrier(2)

        def compete(i):
            with psycopg2.connect(dsn) as cx:
                q = cx.cursor()
                barrier.wait(timeout=5)
                try:
                    q.execute(
                        "select reception_write(%s,%s)",
                        (self.t, Json({**self.data, "request_key": str(i)})),
                    )
                    return True
                except psycopg2.Error as e:
                    self.assertIn(e.pgcode, ["23505", "P0001"])
                    return False

        with futures.ThreadPoolExecutor(2) as pool:
            self.assertEqual(sum(pool.map(compete, [1, 2])), 1)

    def test_no_permission_and_missing_contact(self):
        self.q.execute(
            "update message_permissions set allowed=false where tenant_id=%s", (self.t,)
        )
        with self.assertRaises(psycopg2.Error):
            self.write(**{**self.data, "contact_id": str(uuid.uuid4())})
        self.write()
        self.assertEqual(
            self.one(
                "select array_agg(status) from reception_jobs where tenant_id=%s",
                self.t,
            ),
            ["open"],
        )

    def test_claim_lease(self):
        a = self.write()
        self.assertEqual(
            self.one("select kind from claim_reception_job()"), "confirmed"
        )
        self.assertEqual(self.one("select count(*) from claim_reception_job()"), 0)
        with self.assertRaises(psycopg2.Error):
            self.write(id=a["id"], version=1, status="cancelled")
        self.q.execute(
            "update reception_jobs set updated_at=now()-interval '5 minutes' where status='sending'"
        )
        self.assertEqual(self.one("select count(*) from claim_reception_job()"), 0)
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where status='uncertain' and tenant_id=%s",
                self.t,
            ),
            1,
        )

    def test_closed(self):
        self.q.execute(
            "update tenants set booking_enabled=false where id=%s", (self.t,)
        )
        with self.assertRaises(psycopg2.Error):
            self.write()

    def inbound(
        self,
        cmd="query",
        msg=None,
        reply="Hello",
        sender="919000000001",
        human=False,
        context=None,
        age=0,
    ):
        self.q.execute("update tenants set is_live=true where id=%s", (self.t,))
        return self.one(
            "select reception_inbound(%s,%s,%s,now()-%s*interval '1 second',%s,%s,%s,%s)",
            self.t,
            sender,
            msg or str(uuid.uuid4()),
            age,
            cmd,
            reply,
            human,
            context,
        )

    def test_stop_suppresses_pending_and_replay(self):
        self.write()
        self.assertTrue(self.inbound("stop", "stop1"))
        self.assertFalse(self.inbound("stop", "stop1"))
        self.inbound("start", age=15)
        self.assertFalse(
            self.one(
                "select allowed from message_permissions where tenant_id=%s", self.t
            )
        )
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and status='suppressed'",
                self.t,
            ),
            2,
        )
        self.inbound("start")
        self.assertTrue(
            self.one(
                "select allowed from message_permissions where tenant_id=%s", self.t
            )
        )
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and status='queued'",
                self.t,
            ),
            1,
        )

    def test_lead_dedupe_no_optin_and_human_handoff(self):
        phone = "919000000002"
        self.assertTrue(self.inbound("lead", "first", sender=phone, human=True))
        self.assertFalse(self.inbound("lead", "first", sender=phone, human=True))
        self.inbound(sender=phone)
        self.assertEqual(
            self.one(
                "select count(*) from contacts where tenant_id=%s and phone=%s",
                self.t,
                phone,
            ),
            1,
        )
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and kind='wa_staff'",
                self.t,
            ),
            2,
        )
        self.assertFalse(
            self.one(
                "select allowed from message_permissions where tenant_id=%s and phone=%s",
                self.t,
                phone,
            )
        )
        self.inbound(sender=phone, cmd="stop")
        self.inbound(sender=phone)
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and status in ('open','queued')",
                self.t,
            ),
            0,
        )

    def test_authorised_move_only(self):
        a = self.write()
        self.q.execute(
            "update reception_jobs set remote_id='provider', status='delivered' where tenant_id=%s and kind='confirmed'",
            (self.t,),
        )

        def version():
            return self.one("select version from appointments where id=%s", a["id"])

        from datetime import datetime
        from zoneinfo import ZoneInfo

        dt = (
            datetime.fromisoformat(self.slots[1])
            .astimezone(ZoneInfo("Asia/Kolkata"))
            .strftime("%Y-%m-%d %H:%M")
        )
        self.inbound("slots", reply=dt[:10])
        self.assertIn(
            dt[-5:],
            self.one(
                "select content from reception_jobs where tenant_id=%s and kind='reply'",
                self.t,
            ),
        )
        for bad in [dict(context="wrong"), dict(sender="919000000003"), dict(age=650)]:
            self.inbound("move", reply=dt, **{"context": "provider", **bad})
            self.assertEqual(version(), 1)
        self.assertTrue(
            self.inbound("move", msg="confirmed", reply=dt, context="provider")
        )
        self.assertFalse(
            self.inbound("move", msg="confirmed", reply=dt, context="provider")
        )
        self.inbound("move", reply=dt[:10] + " 13:00", context="provider")
        self.assertEqual(version(), 2)
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and kind='rescheduled'",
                self.t,
            ),
            1,
        )

    def test_missed_and_voice_end_once(self):
        c = self.one(
            "insert into calls(tenant_id,caller_number,missed) values(%s,'+919000000001',true) returning id",
            self.t,
        )
        finish = "select reception_finish(%s,%s,61,'Caller: appointment','Example','neutral')"
        self.assertTrue(self.one(finish, self.t, c))
        self.assertTrue(self.one(finish, self.t, c))
        self.assertEqual(
            self.one("select count(*) from usage_logs where call_id=%s", c), 1
        )
        self.assertEqual(
            float(self.one("select minutes_used from tenants where id=%s", self.t)),
            1.02,
        )
        self.assertEqual(
            self.one(
                "select count(*) from reception_jobs where tenant_id=%s and kind='missed'",
                self.t,
            ),
            1,
        )
        with self.assertRaises(psycopg2.Error):
            self.write(**{**self.data, "phone": "919000000002", "call_id": c})
        self.write(**self.data, call_id=c)
        self.assertEqual(
            self.one(
                "select status from reception_jobs where tenant_id=%s and kind='missed'",
                self.t,
            ),
            "reviewed",
        )
        self.q.execute("update calls set legal_hold=true where id=%s", (c,))
        with self.assertRaises(psycopg2.Error):
            self.one("select reception_scrub(%s,%s)", self.t, c)
        self.q.execute("update calls set legal_hold=false where id=%s", (c,))
        self.assertTrue(self.one("select reception_scrub(%s,%s)", self.t, c))
        self.assertFalse(self.one(finish, self.t, c))
        self.assertIsNone(self.one("select transcript from calls where id=%s", c))

    def test_handover_and_isolation(self):
        c = self.one(
            "insert into calls(tenant_id,caller_number,escalated,transfer_state) values(%s,'919000000001',true,'requested') returning id",
            self.t,
        )
        self.assertEqual(
            self.one("select kind from reception_jobs where call_id=%s", c), "handover"
        )
        a = self.write()
        other = self.one(
            "insert into tenants(name,slug) values('Other',%s) returning id",
            str(uuid.uuid4()),
        )
        try:
            with self.assertRaises(psycopg2.Error):
                self.one(
                    "select reception_write(%s,%s)",
                    other,
                    Json(dict(id=a["id"], version=1, status="cancelled")),
                )
            with self.assertRaises(psycopg2.Error):
                self.one("select reception_finish(%s,%s,1,'x','x','x')", other, c)
            self.assertEqual(
                self.one("select status from appointments where id=%s", a["id"]),
                "confirmed",
            )
            self.assertFalse(
                self.one(
                    "select has_function_privilege('anon','reception_write(uuid,jsonb)','execute')"
                )
            )
            self.assertFalse(
                self.one(
                    "select has_table_privilege('authenticated','reception_jobs','select')"
                )
            )
        finally:
            self.q.execute("delete from tenants where id=%s", (other,))


if __name__ == "__main__":
    unittest.main()
