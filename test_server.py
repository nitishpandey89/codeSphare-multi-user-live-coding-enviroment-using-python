"""Automated Integration & Unit Tests for CodeSphere Backend Server."""

import asyncio
import json
import os
import sys
import unittest
from server import app, room_manager, CodeExecutionEngine, PRESET_TEMPLATES, create_new_room, export_room_zip, health_check, list_templates


class TestCodeSphereEndpoints(unittest.IsolatedAsyncioTestCase):
    async def test_health_check(self):
        """Test API health endpoint"""
        data = await health_check()
        self.assertEqual(data.get("status"), "ok")
        self.assertIn("active_rooms", data)

    async def test_list_templates(self):
        """Test template listing endpoint"""
        templates = await list_templates()
        self.assertIsInstance(templates, list)
        template_ids = [t["id"] for t in templates]
        self.assertIn("python_starter", template_ids)
        self.assertIn("algorithms_dsa", template_ids)
        self.assertIn("web_sandbox", template_ids)
        self.assertIn("javascript_node", template_ids)

    async def test_create_room(self):
        """Test room creation endpoint with template"""
        data = await create_new_room(template_id="python_starter")
        self.assertTrue(data["room_id"].startswith("room-"))
        self.assertIn("main.py", data["files"])
        self.assertEqual(data["active_file"], "main.py")

    async def test_export_room_zip(self):
        """Test room project ZIP export"""
        room_id = "test-export-room"
        room = room_manager.get_or_create_room(room_id)
        room.files["test.py"] = "print('hello from zip')"

        response = await export_room_zip(room_id)
        self.assertEqual(response.media_type, "application/zip")
        self.assertIn("attachment", response.headers["Content-Disposition"])


class TestWebSocketAndExecution(unittest.IsolatedAsyncioTestCase):
    async def test_room_manager_presence_and_state(self):
        """Test RoomManager state transitions and multi-user room lifecycle"""
        room_id = "test-room-async"
        user_id = "user-123"
        
        room = room_manager.get_or_create_room(room_id)
        self.assertIsNotNone(room)
        self.assertIn("main.py", room.files)

        # Update file
        room.files["main.py"] = "x = 42"
        self.assertEqual(room.files["main.py"], "x = 42")
        self.assertEqual(len(room.users), 0)

    async def test_code_execution_engine(self):
        """Test asynchronous Python code execution and streaming sandbox"""
        room_id = "test-exec-room"
        room = room_manager.get_or_create_room(room_id)
        
        files = {
            "main.py": "print('CodeSphere Test Output 12345')\nprint('Line 2 Execution Success')"
        }
        
        stdin_queue = asyncio.Queue()
        execution_id = "exec_test_001"

        # Execute code stream
        await CodeExecutionEngine.execute_code_stream(
            room_id=room_id,
            filename="main.py",
            files=files,
            execution_id=execution_id,
            stdin_queue=stdin_queue
        )
        # Verify execution finishes without dangling process
        self.assertIsNone(room.execution_process)


if __name__ == "__main__":
    unittest.main()
