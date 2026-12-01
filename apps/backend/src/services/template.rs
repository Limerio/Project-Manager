use askama::Template;

use crate::error::{AppError, AppResult};

macro_rules! define_email {
    (
        $vis:vis $mod_name:ident as $Name:ident {
            html: $html:literal,
            text: $text:literal,
            $($field:ident : $ty:ty),+ $(,)?
        }
    ) => {
        mod $mod_name {
            use askama::Template;

            use super::render_pair;
            use crate::error::AppResult;

define_email! {
    pub verify_email as VerifyEmail {
        html: "email/verify.html",
        text: "email/verify.txt",
        name: &'a str,
        verify_url: &'a str,
    }
}

define_email! {
    pub sprint_ending as SprintEnding {
        html: "email/sprint_ending.html",
        text: "email/sprint_ending.txt",
        name: &'a str,
        sprint: &'a str,
        project: &'a str,
        ends_on: chrono::NaiveDate,
        board_url: &'a str,
    }
}

define_email! {
    pub stalled_task_email as StalledTaskEmail {
        html: "email/stalled_task.html",
        text: "email/stalled_task.txt",
        recipient: &'a str,
        task_number: i32,
        title: &'a str,
        assignee: &'a str,
        column: &'a str,
        days: i64,
        project: &'a str,
        board_url: &'a str,
    }
}

#[cfg(test)]
mod tests {
    use chrono::NaiveDate;

    use super::*;

    #[test]
    fn verify_email_renders_brand_and_cta() {
        let (html, text) = VerifyEmail {
            name: "Ada",
            verify_url: "https://example.com/verify-email?token=abc",
        }
        .render()
        .unwrap();
        assert!(html.contains("#3ddc97"));
        assert!(html.contains("Confirm email"));
        assert!(html.contains("Ada"));
        assert!(text.contains("https://example.com/verify-email?token=abc"));
    }

    #[test]
    fn sprint_and_stalled_templates_render() {
        let ends_on = NaiveDate::from_ymd_opt(2026, 12, 2).unwrap();
        let (sprint_html, _) = SprintEnding {
            name: "Keenan",
            sprint: "Sprint Alpha",
            project: "Atlas",
            ends_on,
            board_url: "https://example.com/projects/1/sprints",
        }
        .render()
        .unwrap();
        assert!(sprint_html.contains("Sprint Alpha"));
        assert!(sprint_html.contains("ends tomorrow"));

        let (stalled_html, _) = StalledTaskEmail {
            recipient: "Keenan",
            task_number: 12,
            title: "Ship emails",
            assignee: "Ada",
            column: "In progress",
            days: 3,
            project: "Atlas",
            board_url: "https://example.com/projects/1/sprints",
        }
        .render()
        .unwrap();
        assert!(stalled_html.contains("TASK-12"));
        assert!(stalled_html.contains("#ffb020"));
    }
}
