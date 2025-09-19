const express = require('express');
const database = require('../database/connection');
const router = express.Router();

// Get customer analytics
router.get('/customers', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    // Get new customers in date range
    let newCustomersQuery = `
      SELECT COUNT(*) as new_customers
      FROM customers 
      WHERE 1=1
    `;
    const params = [];
    
    if (start_date && end_date) {
      newCustomersQuery += ` AND DATE(created_at) BETWEEN ? AND ?`;
      params.push(start_date, end_date);
    }
    
    // Get customer growth data
    const growthQuery = `
      SELECT DATE(created_at) as date, COUNT(*) as count
      FROM customers 
      WHERE DATE(created_at) >= DATE('now', '-30 days')
      GROUP BY DATE(created_at)
      ORDER BY date ASC
    `;
    
    // Get active/inactive counts
    const statusQuery = `
      SELECT 
        status,
        COUNT(*) as count
      FROM customers 
      GROUP BY status
    `;

    const [newCustomersResult, growthData, statusData] = await Promise.all([
      database.get(newCustomersQuery, params),
      database.all(growthQuery),
      database.all(statusQuery)
    ]);

    const response = {
      new_customers: newCustomersResult?.new_customers || 0,
      growth_data: growthData || [],
      active_customers: statusData.find(s => s.status === 'active')?.count || 0,
      inactive_customers: statusData.find(s => s.status === 'inactive')?.count || 0
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching customer analytics:', error);
    res.status(500).json({ error: 'Failed to fetch customer analytics' });
  }
});

// Get label analytics
router.get('/labels', async (req, res) => {
  try {
    // Get total labels count
    const totalLabelsQuery = `SELECT COUNT(*) as total_labels FROM labels`;
    
    // Get label distribution
    const distributionQuery = `
      SELECT 
        l.id,
        l.name,
        l.color,
        COUNT(cl.customer_id) as count
      FROM labels l
      LEFT JOIN customer_labels cl ON l.id = cl.label_id
      GROUP BY l.id, l.name, l.color
      ORDER BY count DESC
    `;

    const [totalLabelsResult, distributionData] = await Promise.all([
      database.get(totalLabelsQuery),
      database.all(distributionQuery)
    ]);

    const response = {
      total_labels: totalLabelsResult?.total_labels || 0,
      distribution: distributionData || [],
      most_popular: distributionData.length > 0 ? distributionData[0].name : null
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching label analytics:', error);
    res.status(500).json({ error: 'Failed to fetch label analytics' });
  }
});

// Get group analytics
router.get('/groups', async (req, res) => {
  try {
    // Get total groups count
    const totalGroupsQuery = `SELECT COUNT(*) as total_groups FROM customer_groups`;
    
    // Get group size data
    const sizeDataQuery = `
      SELECT 
        cg.id,
        cg.name,
        COUNT(gm.customer_id) as member_count
      FROM customer_groups cg
      LEFT JOIN group_members gm ON cg.id = gm.group_id
      GROUP BY cg.id, cg.name
      ORDER BY member_count DESC
    `;

    // Get average group size
    const avgSizeQuery = `
      SELECT AVG(member_count) as avg_size FROM (
        SELECT COUNT(gm.customer_id) as member_count
        FROM customer_groups cg
        LEFT JOIN group_members gm ON cg.id = gm.group_id
        GROUP BY cg.id
      )
    `;

    const [totalGroupsResult, sizeData, avgSizeResult] = await Promise.all([
      database.get(totalGroupsQuery),
      database.all(sizeDataQuery),
      database.get(avgSizeQuery)
    ]);

    const response = {
      total_groups: totalGroupsResult?.total_groups || 0,
      size_data: sizeData || [],
      average_size: Math.round(avgSizeResult?.avg_size || 0)
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching group analytics:', error);
    res.status(500).json({ error: 'Failed to fetch group analytics' });
  }
});

// Get reminder analytics
router.get('/reminders', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    // Get reminder counts by status
    const statusQuery = `
      SELECT 
        status,
        COUNT(*) as count
      FROM reminders 
      GROUP BY status
    `;

    // Get total reminders count
    const totalQuery = `SELECT COUNT(*) as total_count FROM reminders`;

    // Get reminders in date range if specified
    let dateRangeQuery = `
      SELECT COUNT(*) as period_count
      FROM reminders 
      WHERE 1=1
    `;
    const params = [];
    
    if (start_date && end_date) {
      dateRangeQuery += ` AND DATE(created_at) BETWEEN ? AND ?`;
      params.push(start_date, end_date);
    }

    // Get overdue reminders
    const overdueQuery = `
      SELECT COUNT(*) as overdue_count
      FROM reminders 
      WHERE status = 'pending' 
        AND datetime(reminder_date) < datetime('now')
    `;

    const [statusData, totalResult, periodResult, overdueResult] = await Promise.all([
      database.all(statusQuery),
      database.get(totalQuery),
      database.get(dateRangeQuery, params),
      database.get(overdueQuery)
    ]);

    const response = {
      total_count: totalResult?.total_count || 0,
      period_count: periodResult?.period_count || 0,
      pending_count: statusData.find(s => s.status === 'pending')?.count || 0,
      completed_count: statusData.find(s => s.status === 'completed')?.count || 0,
      overdue_count: overdueResult?.overdue_count || 0,
      status_data: statusData || []
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching reminder analytics:', error);
    res.status(500).json({ error: 'Failed to fetch reminder analytics' });
  }
});

// Get comprehensive dashboard data
router.get('/dashboard', async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    // Get all analytics data in parallel
    const [customersRes, labelsRes, groupsRes, remindersRes] = await Promise.all([
      new Promise((resolve, reject) => {
        req.query = { start_date, end_date };
        router.handle({ ...req, url: '/customers', method: 'GET' }, {
          json: resolve,
          status: () => ({ json: reject })
        });
      }),
      new Promise((resolve, reject) => {
        router.handle({ ...req, url: '/labels', method: 'GET' }, {
          json: resolve,
          status: () => ({ json: reject })
        });
      }),
      new Promise((resolve, reject) => {
        router.handle({ ...req, url: '/groups', method: 'GET' }, {
          json: resolve,
          status: () => ({ json: reject })
        });
      }),
      new Promise((resolve, reject) => {
        req.query = { start_date, end_date };
        router.handle({ ...req, url: '/reminders', method: 'GET' }, {
          json: resolve,
          status: () => ({ json: reject })
        });
      })
    ]);

    const response = {
      customers: customersRes,
      labels: labelsRes,
      groups: groupsRes,
      reminders: remindersRes,
      generated_at: new Date().toISOString()
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching dashboard analytics:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard analytics' });
  }
});

// Get system health metrics
router.get('/health', async (req, res) => {
  try {
    // Database health check
    const dbHealthQuery = `SELECT 1 as health`;
    
    // Get table sizes
    const tableStatsQuery = `
      SELECT 
        'customers' as table_name,
        COUNT(*) as record_count
      FROM customers
      UNION ALL
      SELECT 
        'labels' as table_name,
        COUNT(*) as record_count
      FROM labels
      UNION ALL
      SELECT 
        'customer_groups' as table_name,
        COUNT(*) as record_count
      FROM customer_groups
      UNION ALL
      SELECT 
        'reminders' as table_name,
        COUNT(*) as record_count
      FROM reminders
    `;

    const [dbHealth, tableStats] = await Promise.all([
      database.get(dbHealthQuery),
      database.all(tableStatsQuery)
    ]);

    const response = {
      database_healthy: !!dbHealth,
      table_stats: tableStats.reduce((acc, stat) => {
        acc[stat.table_name] = stat.record_count;
        return acc;
      }, {}),
      last_updated: new Date().toISOString()
    };

    res.json(response);

  } catch (error) {
    console.error('Error fetching health metrics:', error);
    res.status(500).json({ error: 'Failed to fetch health metrics' });
  }
});

module.exports = router;